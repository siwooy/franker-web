import { useEffect, useState, type RefObject } from 'react';
import type { ID } from '@/data/types';
import { backend } from './backend';
import { resize, type ResizeJob, type ResizeResult } from './imageCore';
import { onForget, SIZED_CACHE } from './mediaCache';
import { getScroller } from './motion';
import { thumbOf } from './variants';

/**
 * Pictures, at the size they are drawn.
 *
 * Why they were slow: a post's photo went up exactly as the phone took it —
 * four to eight megabytes, four thousand pixels wide — and every feed card
 * downloaded and decoded all of it to fill a box 640 wide. Avatars were the
 * same at 1800px, drawn at 34. Nothing was kept between visits, each picture
 * cost a round trip just to be allowed to fetch it, and the images only
 * started loading once they had already scrolled into view.
 *
 * Now:
 *  - a new photo is written out twice before it leaves the phone, a full copy
 *    (2048 on the long edge) and a feed copy (1080), both WebP where the
 *    browser can write it. The feed draws the small one; the lightbox shows it
 *    at once and swaps in the full one when it has decoded.
 *  - anything uploaded before that — and every avatar and banner — is scaled
 *    down here, once, in a worker, and the small copy is kept on disk.
 *  - pictures start loading well before they reach the screen.
 *
 * The file id says which kind a picture is: one uploaded with a feed copy
 * ends in `_t` (plus its extension on the server), and the copy sits beside it
 * under `_thumb`. Old ids never match, so nothing needed migrating.
 */

/** the long edge of each copy a new photo gets */
export const EDGE = { full: 2048, feed: 1080, avatar: 512, banner: 1800 } as const;

export { thumbOf };

/* ================================================================
   the worker
   ================================================================ */

let worker: Worker | null | undefined;
let seq = 0;
const waiting = new Map<number, { ok: (r: ResizeResult) => void; no: (e: Error) => void }>();

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') throw new Error('no worker');
    const w = new Worker(new URL('./image.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<{ id: number; result?: ResizeResult; error?: string }>) => {
      const job = waiting.get(e.data.id);
      if (!job) return;
      waiting.delete(e.data.id);
      if (e.data.result) job.ok(e.data.result);
      else job.no(new Error(e.data.error || 'resize failed'));
    };
    /* a worker that cannot start is not retried: the main thread takes over */
    w.onerror = () => {
      worker = null;
      for (const job of waiting.values()) job.no(new Error('worker failed'));
      waiting.clear();
    };
    worker = w;
  } catch {
    worker = null;
  }
  return worker;
}

/* two at a time: each one holds a decoded photograph in memory while it works */
let busy = 0;
const line: (() => void)[] = [];
async function slot<T>(fn: () => Promise<T>): Promise<T> {
  if (busy >= 2) await new Promise<void>((go) => line.push(go));
  busy++;
  try {
    return await fn();
  } finally {
    busy--;
    line.shift()?.();
  }
}

function run(job: ResizeJob): Promise<ResizeResult> {
  return slot(() => {
    const w = getWorker();
    if (!w) return resize(job);
    return new Promise<ResizeResult>((ok, no) => {
      const id = ++seq;
      waiting.set(id, { ok, no });
      w.postMessage({ id, job });
    }).catch(() => resize(job));
  });
}

/* ================================================================
   before an upload
   ================================================================ */

export type Prepared = {
  /** what goes up as the picture itself */
  full: File;
  /** the feed copy, or null when the picture is already about that small */
  thumb: Blob | null;
};

const stemOf = (name: string) => name.replace(/\.[^.]+$/, '') || 'picture';
const extFor = (type: string) => (type === 'image/webp' ? '.webp' : type === 'image/png' ? '.png' : '.jpg');

/**
 * A photo, ready to post: at most 2048 on its long edge, and a 1080 copy for
 * the feed. A gif keeps its frames and anything this browser cannot decode —
 * heic on most of them — goes up as it came, which is no worse than before.
 */
export async function prepareImage(file: File): Promise<Prepared> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return { full: file, thumb: null };
  try {
    const { outs, width, height } = await run({
      blob: file,
      edges: [EDGE.full, EDGE.feed],
      quality: 0.84,
      maxBytes: 1_200_000,
    });
    const [full, thumb] = outs;
    /* the scaled copy wins when it is lighter, and always when the original is
       far bigger than anybody will look at it: a 4000px picture is slow to
       decode whatever it weighs */
    const oversize = Math.max(width, height) > EDGE.full * 1.15;
    const fullFile =
      full && (oversize || full.size < file.size)
        ? new File([full], stemOf(file.name) + extFor(full.type), { type: full.type })
        : file;
    return { full: fullFile, thumb };
  } catch {
    return { full: file, thumb: null };
  }
}

/** one picture at one size — an avatar, a banner — with no second copy */
export async function shrinkTo(file: File, edge: number): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  try {
    const { outs } = await run({ blob: file, edges: [edge], quality: 0.86, maxBytes: 600_000 });
    const out = outs[0];
    return out && out.size < file.size ? new File([out], stemOf(file.name) + extFor(out.type), { type: out.type }) : file;
  } catch {
    return file;
  }
}

/* ================================================================
   drawing one
   ================================================================ */

/* object urls for copies made this session, by size and id */
const made = new Map<string, string>();
const making = new Map<string, Promise<string | null>>();
const keyOf = (id: ID, edge: number) => `${edge}|${id}`;
/* the cache api only takes http(s) urls as keys; this one is never fetched */
const cacheKey = (key: string) => `https://franker.invalid/sized/${encodeURIComponent(key)}`;

onForget(() => {
  for (const u of made.values()) URL.revokeObjectURL(u);
  made.clear();
});

async function sizedCache(): Promise<Cache | null> {
  try {
    return typeof caches === 'undefined' ? null : await caches.open(SIZED_CACHE);
  } catch {
    return null;
  }
}

function keep(key: string, blob: Blob): string {
  const u = URL.createObjectURL(blob);
  made.set(key, u);
  return u;
}

async function make(id: ID, edge: number, key: string): Promise<string | null> {
  const cache = await sizedCache();
  const kept = await cache?.match(cacheKey(key)).catch(() => undefined);
  if (kept) return keep(key, await kept.blob());

  const src = await backend.files.url(id);
  if (!src) return null;
  let blob: Blob;
  try {
    const res = await fetch(src);
    if (!res.ok) return src;
    blob = await res.blob();
  } catch {
    /* the bytes cannot be read from here; the plain url still draws */
    return src;
  }
  let out: Blob | null;
  try {
    out = (await run({ blob, edges: [edge], quality: 0.82 })).outs[0];
  } catch {
    /* not a picture this browser can decode; let the <img> have a go */
    return src;
  }
  const final = out || blob;
  cache
    ?.put(cacheKey(key), new Response(final, { headers: { 'content-type': final.type || 'image/jpeg' } }))
    .catch(() => undefined);
  return keep(key, final);
}

/** the url to draw right now, if there is one without waiting */
export function peekPicture(id: ID, edge: number): string | null {
  const t = thumbOf(id);
  if (t) return backend.files.urlSync(t);
  return made.get(keyOf(id, edge)) || null;
}

/**
 * A url for `id` no bigger than `edge` on its long side: the feed copy if it
 * was uploaded with one, otherwise a copy made here and kept on disk.
 */
export function picture(id: ID, edge: number): Promise<string | null> {
  const t = thumbOf(id);
  if (t) return backend.files.url(t);
  const key = keyOf(id, edge);
  const done = made.get(key);
  if (done) return Promise.resolve(done);
  let p = making.get(key);
  if (!p) {
    p = make(id, edge, key).finally(() => making.delete(key));
    making.set(key, p);
  }
  return p;
}

/** start fetching and decoding a full-size picture before anybody asks */
export function warmFull(id: ID | undefined): void {
  if (!id) return;
  backend.files.url(id).then((u) => {
    if (!u) return;
    const img = new Image();
    img.decoding = 'async';
    img.src = u;
    img.decode().catch(() => undefined);
  });
}

/**
 * `picture`, as a hook. `active` holds the work back until the picture is
 * about to be seen; what is already in memory shows regardless.
 */
export function usePicture(id: ID | undefined, edge: number, active = true): string | null {
  const key = id ? keyOf(id, edge) : '';
  const [got, setGot] = useState<{ key: string; src: string | null }>(() => ({
    key,
    src: id ? peekPicture(id, edge) : null,
  }));

  useEffect(() => {
    if (!id) return;
    const now = peekPicture(id, edge);
    if (now) {
      setGot({ key, src: now });
      return;
    }
    if (!active) return;
    let live = true;
    picture(id, edge).then((src) => {
      if (live) setGot({ key, src });
    });
    return () => {
      live = false;
    };
    // key carries id and edge
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, active]);

  if (!id) return null;
  return got.key === key ? got.src : peekPicture(id, edge);
}

/* ================================================================
   near the screen
   The browser's own loading="lazy" measures against the window, and in
   franker the window never scrolls — the middle column does. A picture
   inside it counted as off screen until it was actually on screen, so every
   one started loading the moment it appeared and the feed filled in behind
   your thumb. These observers watch the column itself, and start a picture
   a screen and a half before it gets there.
   ================================================================ */

const observers = new Map<Element | null, IntersectionObserver>();
const wakers = new WeakMap<Element, () => void>();

function observer(root: Element | null): IntersectionObserver {
  let io = observers.get(root);
  if (!io) {
    io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          wakers.get(e.target)?.();
          io!.unobserve(e.target);
        }
      },
      { root, rootMargin: '150% 0px 150% 0px' },
    );
    observers.set(root, io);
  }
  return io;
}

/** true once `ref` has come within a screen and a half of being seen */
export function useNear(ref: RefObject<Element | null>, always = false): boolean {
  const [near, setNear] = useState(always);
  useEffect(() => {
    const el = ref.current;
    if (near || !el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return;
    }
    const scroller = getScroller();
    const io = observer(scroller && scroller.contains(el) ? scroller : null);
    wakers.set(el, () => setNear(true));
    io.observe(el);
    return () => {
      io.unobserve(el);
      wakers.delete(el);
    };
  }, [near, ref]);
  return near || always;
}
