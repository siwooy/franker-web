/* franker's service worker. It does one thing: keep the pictures.
 *
 * Every picture franker shows comes from the storage server, and every one of
 * them lives at a path that never changes — a new upload gets a new name. So
 * once a picture's bytes have come down, there is never a reason to ask for
 * them again. The browser's own cache cannot know that: a private picture's
 * url carries a fresh signing token each time it is asked for, and a url that
 * differs by one character is a different cache entry. This keeps them by
 * path, and answers from disk.
 *
 * Nothing else is touched. The app, its scripts and every api call go
 * straight to the network exactly as they would with no worker at all, so a
 * deploy is never stuck behind a stale copy of the page.
 *
 * Signing out empties it (lib/mediaCache posts 'franker:forget').
 */

const CACHE = 'franker-media-v1';
/* enough for a long scroll through the school, bounded so it cannot grow for a year */
const MAX = 600;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

/* /storage/v1/object/{public|sign|authenticated}/<bucket>/<path> and the
   image-render equivalents, on whatever host the storage server lives */
const STORAGE = /\/storage\/v1\/(?:object|render\/image)\/(?:public|sign|authenticated)\/(.+)$/;

function keyFor(url) {
  const m = STORAGE.exec(url.pathname);
  if (!m) return null;
  /* the same bytes whether they were asked for signed or public */
  return `${url.origin}/franker-media/${m[1]}`;
}

let puts = 0;
async function trim(cache) {
  const keys = await cache.keys();
  /* keys come back oldest first */
  for (let i = 0; i < keys.length - MAX; i++) await cache.delete(keys[i]);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  const key = keyFor(url);
  if (!key) return;

  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(key);
      if (hit) return hit;
      /* fetched in cors mode so the response is readable and can be kept at
         its real size; an opaque one is counted against the quota as several
         megabytes whatever it holds */
      const res = await fetch(req.url, { mode: 'cors', credentials: 'omit' });
      const type = res.headers.get('content-type') || '';
      if (res.ok && type.startsWith('image/')) {
        e.waitUntil(
          cache.put(key, res.clone()).then(() => {
            if (++puts % 25 === 0) return trim(cache);
          }),
        );
      }
      return res;
    })().catch(() => fetch(req)),
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'franker:forget') e.waitUntil(caches.delete(CACHE));
});
