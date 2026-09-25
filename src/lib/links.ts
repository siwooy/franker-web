import { useEffect, useState } from 'react';
import { safeHref } from './format';

/**
 * Links: found in what people write, and turned into something you can see.
 *
 * A url in a post used to sit there as grey text you could not even tap. Now
 * it is a link in the sentence, and the first one in a post or a message gets
 * a card under it — the page's own picture, title and description, the way
 * every social app shows a link. A YouTube, Vimeo or Spotify link gets the
 * thing itself: the video or the track, playable where it is.
 *
 * The card's details come from /api/unfurl (functions/api/unfurl.ts), which
 * reads the page's own preview tags on the server, since a browser is not
 * allowed to read another site's html. They are kept here for a day, so a
 * feed full of the same link asks once.
 */

/* http(s) links, and the bare www. form people type; stops before the
   punctuation a sentence puts after a link */
const URL_RE =
  /(?:\b(?:https?:\/\/|www\.)[^\s<>"'`]+[^\s<>"'`.,;:!?)\]}]|(?<![@\w.-])(?:[a-z0-9-]+\.)+(?:com|org|net|io|dev|app|co|club|edu|gov|me|ly|gg|tv|ai|so|xyz|site|page|kr|uk|au|nz|ca|jp|de|fr)\b(?:\/[^\s<>"'`]*[^\s<>"'`.,;:!?)\]}])?)/gi;

export type TextRun = { text: string; href?: string };

/** a run of text cut into its plain parts and its links */
export function splitLinks(text: string): TextRun[] {
  const out: TextRun[] = [];
  let last = 0;
  for (const m of text.matchAll(URL_RE)) {
    const at = m.index ?? 0;
    const href = safeHref(m[0]);
    if (!href) continue;
    if (at > last) out.push({ text: text.slice(last, at) });
    out.push({ text: m[0], href });
    last = at + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/** the first link in some text, ready to open */
export function firstLink(text: string | undefined): string | undefined {
  if (!text) return undefined;
  for (const m of text.matchAll(URL_RE)) {
    const href = safeHref(m[0]);
    if (href) return href;
  }
  return undefined;
}

/** how a link reads in a sentence: host and path, without the scheme or a long tail */
export function shortLink(href: string): string {
  try {
    const u = new URL(href);
    const path = (u.pathname + u.search).replace(/\/$/, '');
    const shown = u.host.replace(/^www\./, '') + path;
    return shown.length > 42 ? shown.slice(0, 40) + '…' : shown;
  } catch {
    return href;
  }
}

export function hostOf(href: string): string {
  try {
    return new URL(href).host.replace(/^www\./, '');
  } catch {
    return href;
  }
}

/* ---------------- links into franker itself ---------------- */

const HOME = new Set(['franker.club', 'www.franker.club', 'franker.pages.dev']);

/** the path of a link that points into franker, or null for anywhere else */
export function homePath(href: string): string | null {
  try {
    const u = new URL(href);
    const here = typeof location !== 'undefined' ? location.host : '';
    return HOME.has(u.host) || u.host === here ? u.pathname : null;
  } catch {
    return null;
  }
}

/* ---------------- the things a link can be played as ---------------- */

export type Embed =
  | { kind: 'youtube'; id: string; start: number }
  | { kind: 'vimeo'; id: string }
  | { kind: 'spotify'; path: string; tall: boolean };

export function embedOf(href: string): Embed | null {
  let u: URL;
  try {
    u = new URL(href);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  const seconds = (t: string | null) => {
    if (!t) return 0;
    const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(t);
    return m ? (+(m[1] || 0)) * 3600 + (+(m[2] || 0)) * 60 + +(m[3] || 0) : 0;
  };
  if (host === 'youtu.be') {
    const id = u.pathname.slice(1).split('/')[0];
    return /^[\w-]{11}$/.test(id) ? { kind: 'youtube', id, start: seconds(u.searchParams.get('t')) } : null;
  }
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const v = u.searchParams.get('v');
    const fromPath = /^\/(?:shorts|embed|live)\/([\w-]{11})/.exec(u.pathname)?.[1];
    const id = v || fromPath;
    return id && /^[\w-]{11}$/.test(id) ? { kind: 'youtube', id, start: seconds(u.searchParams.get('t')) } : null;
  }
  if (host === 'vimeo.com') {
    const id = /^\/(\d+)/.exec(u.pathname)?.[1];
    return id ? { kind: 'vimeo', id } : null;
  }
  if (host === 'open.spotify.com') {
    const m = /^\/(?:intl-[a-z-]+\/)?(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]+)/.exec(u.pathname);
    return m ? { kind: 'spotify', path: `${m[1]}/${m[2]}`, tall: m[1] !== 'track' && m[1] !== 'episode' } : null;
  }
  return null;
}

/* ---------------- a page's own preview ---------------- */

export type Preview = {
  url: string;
  title?: string;
  description?: string;
  image?: string;
  site?: string;
};

const DAY = 24 * 3600 * 1000;
const KEY = 'franker.previews.v1';
const kept = new Map<string, { p: Preview | null; at: number }>();
const asking = new Map<string, Promise<Preview | null>>();
try {
  const raw = JSON.parse(localStorage.getItem(KEY) || '[]') as [string, { p: Preview | null; at: number }][];
  for (const [k, v] of raw) if (Date.now() - v.at < DAY) kept.set(k, v);
} catch {
  /* nothing kept */
}
let saving = 0;
function keep(url: string, p: Preview | null) {
  kept.set(url, { p, at: Date.now() });
  window.clearTimeout(saving);
  saving = window.setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify([...kept].slice(-150)));
    } catch {
      /* only a head start */
    }
  }, 600);
}

function ask(url: string): Promise<Preview | null> {
  const hit = kept.get(url);
  if (hit && Date.now() - hit.at < DAY) return Promise.resolve(hit.p);
  let p = asking.get(url);
  if (!p) {
    p = fetch(`/api/unfurl?url=${encodeURIComponent(url)}`)
      .then(async (res) => {
        /* the dev server answers every path with the app's own page */
        if (!res.ok || !(res.headers.get('content-type') || '').includes('json')) return null;
        const got = (await res.json()) as Preview;
        return got && (got.title || got.image) ? got : null;
      })
      .catch(() => null)
      .then((got) => {
        keep(url, got);
        return got;
      })
      .finally(() => asking.delete(url));
    asking.set(url, p);
  }
  return p;
}

/** a link's preview: undefined while asking, null when the page has none */
export function usePreview(url: string | undefined, active = true): Preview | null | undefined {
  const [got, setGot] = useState<{ url?: string; p: Preview | null | undefined }>(() => ({
    url,
    p: url ? kept.get(url)?.p : undefined,
  }));
  useEffect(() => {
    if (!url || !active) return;
    const hit = kept.get(url);
    if (hit) {
      setGot({ url, p: hit.p });
      return;
    }
    let live = true;
    ask(url).then((p) => live && setGot({ url, p }));
    return () => {
      live = false;
    };
  }, [url, active]);
  return got.url === url ? got.p : url ? kept.get(url)?.p : undefined;
}
