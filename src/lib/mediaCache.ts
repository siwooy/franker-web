/**
 * The two caches franker keeps of pictures on the device, and the one switch
 * that empties both.
 *
 *  - `franker-media-v1` is the service worker's (public/sw.js): the bytes of
 *    every picture the storage server has sent, keyed by its path, so a
 *    reload or a second visit draws from disk instead of the network.
 *  - `franker-sized-v1` is lib/images': the copies made on this device at the
 *    size a screen actually draws them — a 40px avatar is not decoded from a
 *    1800px upload twice.
 *
 * Signing out empties both. Most of what is in them anyone could see, but a
 * chat's pictures are not, and the next person to use this browser should
 * not find them sitting on disk.
 *
 * Imports nothing, so the backend and the image pipeline can both reach it
 * without reaching each other.
 */

export const MEDIA_CACHE = 'franker-media-v1';
export const SIZED_CACHE = 'franker-sized-v1';

const listeners = new Set<() => void>();

/** somebody holding copies in memory wants to hear about a sign-out */
export function onForget(fn: () => void): void {
  listeners.add(fn);
}

export function forgetMedia(): void {
  for (const fn of listeners) fn();
  try {
    navigator.serviceWorker?.controller?.postMessage('franker:forget');
  } catch {
    /* no worker, nothing to tell */
  }
  if (typeof caches === 'undefined') return;
  caches.delete(MEDIA_CACHE).catch(() => undefined);
  caches.delete(SIZED_CACHE).catch(() => undefined);
}
