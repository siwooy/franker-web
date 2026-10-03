/**
 * GET /api/unfurl?url=<a link> → { url, title, description, image, site }
 *
 * A Cloudflare Pages Function: Pages deploys everything under /functions
 * beside the site, on the same origin, so the app can ask it without CORS
 * and without handing anybody's links to a third-party unfurling service.
 *
 * It reads the page's own preview tags — Open Graph, then Twitter's, then the
 * plain <title> — from the first part of its html, and nothing else. What it
 * returns is a few strings, never the page, so it cannot be used as a proxy
 * for someone else's content. Answers are cached at the edge for a day.
 *
 * Guard rails: http(s) only, no bare IPs or local names (a Worker cannot
 * reach a private network anyway; this does not rely on that), a six-second
 * timeout, and at most 512 KB of a page read.
 */

type Preview = { url: string; title?: string; description?: string; image?: string; site?: string };

const LIMIT = 512 * 1024;
const TIMEOUT = 6000;
const DAY = 86400;

const json = (body: unknown, status = 200, maxAge = DAY) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': `public, max-age=${maxAge}`,
      'x-content-type-options': 'nosniff',
    },
  });

function allowed(u: URL): boolean {
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
  const host = u.hostname.toLowerCase();
  if (!host.includes('.') || host.endsWith('.local') || host.endsWith('.internal') || host === 'localhost') return false;
  /* a bare address, v4 or v6 — nobody shares a link like that */
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[')) return false;
  /* franker's own links are drawn from its own data, never read back from itself */
  if (HOME.has(host.replace(/\.$/, ''))) return false;
  return true;
}

const HOME = new Set(['franker.club', 'www.franker.club', 'franker.pages.dev']);
const HOPS = 4;

/* a fetch that checks every hop of a redirect against the same rules, rather
   than following blindly and only looking at where it ended up */
async function follow(start: URL, init: RequestInit): Promise<Response | null> {
  let at = start;
  for (let hop = 0; hop <= HOPS; hop++) {
    const res = await fetch(at.href, { ...init, redirect: 'manual' });
    const to = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
    if (!to) return res;
    res.body?.cancel().catch(() => undefined);
    try {
      at = new URL(to, at);
    } catch {
      return null;
    }
    if (!allowed(at)) return null;
  }
  return null;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };
function decode(s: string): string {
  return s
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (m, e: string) => {
      if (e[0] === '#') {
        const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
      }
      return ENTITIES[e.toLowerCase()] ?? m;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

const clip = (s: string | undefined, n: number) => {
  if (!s) return undefined;
  const t = decode(s);
  return t ? (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t) : undefined;
};

/** the first `LIMIT` bytes of a body, as a stream */
function capped(body: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
  let seen = 0;
  const reader = body.getReader();
  return new ReadableStream({
    async pull(ctrl) {
      const { done, value } = await reader.read();
      if (done || seen >= LIMIT) {
        ctrl.close();
        reader.cancel().catch(() => undefined);
        return;
      }
      seen += value.byteLength;
      ctrl.enqueue(value);
    },
    cancel() {
      reader.cancel().catch(() => undefined);
    },
  });
}

/* YouTube and Vimeo answer a bot with a consent page, not their tags; both
   publish the same details as oEmbed, which is what it is for */
async function oembed(target: URL): Promise<Preview | null> {
  const host = target.hostname.replace(/^(www|m|music)\./, '');
  const api =
    host === 'youtube.com' || host === 'youtu.be'
      ? `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(target.href)}`
      : host === 'vimeo.com'
        ? `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(target.href)}`
        : null;
  if (!api) return null;
  try {
    const res = await fetch(api, { signal: AbortSignal.timeout(TIMEOUT) });
    if (!res.ok) return null;
    const o = (await res.json()) as { title?: string; author_name?: string; thumbnail_url?: string; provider_name?: string };
    return {
      url: target.href,
      title: clip(o.title, 140),
      description: clip(o.author_name, 120),
      image: o.thumbnail_url,
      site: o.provider_name?.toLowerCase(),
    };
  } catch {
    return null;
  }
}

async function read(target: URL): Promise<Preview | null> {
  const embedded = await oembed(target);
  if (embedded) return embedded;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT);
  try {
    const res = await follow(target, {
      signal: abort.signal,
      headers: {
        /* the name link previewers go by; plenty of sites only serve their
           preview tags to something that says what it is */
        'user-agent': 'Mozilla/5.0 (compatible; frankerbot/1.0; +https://franker.club)',
        accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
      },
    });
    if (!res) return null;
    const final = new URL(res.url || target.href);
    if (!res.ok || !allowed(final)) return null;
    const type = res.headers.get('content-type') || '';

    /* a link straight to a picture is its own preview */
    if (type.startsWith('image/')) {
      res.body?.cancel().catch(() => undefined);
      return { url: final.href, image: final.href, site: final.hostname.replace(/^www\./, '') };
    }
    if (!type.includes('html') || !res.body) {
      res.body?.cancel().catch(() => undefined);
      return null;
    }

    const meta: Record<string, string> = {};
    let title = '';
    let inTitle = false;
    const rewriter = new HTMLRewriter()
      .on('meta', {
        element(el) {
          const key = (el.getAttribute('property') || el.getAttribute('name') || el.getAttribute('itemprop') || '').toLowerCase();
          const value = el.getAttribute('content');
          if (key && value && !(key in meta)) meta[key] = value;
        },
      })
      .on('title', {
        element() {
          inTitle = !title;
        },
        text(t) {
          if (inTitle) title += t.text;
          if (t.lastInTextNode) inTitle = false;
        },
      });
    await rewriter.transform(new Response(capped(res.body), { headers: res.headers })).arrayBuffer();

    const pick = (...keys: string[]) => keys.map((k) => meta[k]).find((v) => v && v.trim());
    let image = pick('og:image:secure_url', 'og:image', 'og:image:url', 'twitter:image', 'twitter:image:src', 'image');
    if (image) {
      try {
        const u = new URL(decode(image), final);
        image = u.protocol === 'https:' || u.protocol === 'http:' ? u.href : undefined;
      } catch {
        image = undefined;
      }
    }
    const preview: Preview = {
      url: final.href,
      title: clip(pick('og:title', 'twitter:title') || title, 140),
      description: clip(pick('og:description', 'twitter:description', 'description'), 260),
      image,
      site: clip(pick('og:site_name', 'application-name'), 60) || final.hostname.replace(/^www\./, ''),
    };
    return preview.title || preview.image ? preview : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function onRequestGet(context: { request: Request; waitUntil: (p: Promise<unknown>) => void }) {
  const { request } = context;
  /* only the app asks this, from its own pages. A browser stamps the header
     and a page cannot forge it; a script can, so this turns away drive-by use
     of the reader rather than a determined one (a rate limit at the edge does
     that — DEPLOYING.md) */
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return json({ error: 'not from franker' }, 403, 0);
  const raw = new URL(request.url).searchParams.get('url') || '';
  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return json({ error: 'not a link' }, 400, 60);
  }
  if (raw.length > 2048 || !allowed(target)) return json({ error: 'not a link we will read' }, 400, 60);

  /* one read a day per link, for everyone */
  const cache = (caches as unknown as { default: Cache }).default;
  const key = new Request(`https://unfurl.franker.cache/?url=${encodeURIComponent(target.href)}`);
  const hit = await cache.match(key);
  if (hit) return hit;

  const preview = await read(target);
  /* a page with nothing to show is remembered too, for less time */
  const res = preview ? json(preview) : json({ url: target.href }, 200, 3600);
  context.waitUntil(cache.put(key, res.clone()));
  return res;
}
