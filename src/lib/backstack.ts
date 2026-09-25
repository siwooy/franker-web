import { useEffect, useRef } from 'react';

/**
 * The phone's back button, and the browser's.
 *
 * On a phone, back is how you get out of things: a photo, a sheet, a chat.
 * franker's overlays were only state, so back skipped straight past them and
 * left the page — out of the app, from inside a photo. Each one now leaves an
 * entry in the history when it opens (same address, nothing to see in the
 * url), and back closes it the way its own close does, animation and all.
 *
 * The other half is closing one from inside it. Its entry is taken back off
 * with a history.back() the app swallows, so the history stays what you
 * walked through. If that close came with a navigation (opening a post from
 * the photo viewer), the new screen is already on top by the time the entry
 * is looked at; it is left where it is and skipped over if back ever lands
 * on it.
 *
 * This listens before the router does (it is registered at import, the
 * router in an effect) and stops the pops it handles from reaching it.
 */

type Entry = { key: string; close: () => void; popped: boolean };

const stack: Entry[] = [];
/* our own history.back() calls, whose popstate is ours to swallow */
let swallow = 0;
let seq = 0;

const isOurs = (state: unknown): state is { frOverlay: string } =>
  !!state && typeof state === 'object' && 'frOverlay' in (state as Record<string, unknown>);

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', (e) => {
    if (swallow > 0) {
      swallow--;
      e.stopImmediatePropagation();
      return;
    }
    /* back while something is open: close the top one */
    const top = stack[stack.length - 1];
    if (top) {
      stack.pop();
      top.popped = true;
      e.stopImmediatePropagation();
      top.close();
      return;
    }
    /* landed on the entry of something that closed with a navigation: step over it */
    if (isOurs(e.state)) {
      e.stopImmediatePropagation();
      /* not swallowed: wherever this lands, the router has to follow */
      history.back();
    }
  });
}

/**
 * While `open`, back closes this by calling `close`. Closing it any other way
 * takes its history entry back out.
 */
export function useBackClose(open: boolean, close: () => void, name: string) {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    const entry: Entry = { key: `${name}:${++seq}`, close: () => latest.current(), popped: false };
    history.pushState({ ...(history.state || {}), frOverlay: entry.key }, '', location.href);
    stack.push(entry);
    return () => {
      if (entry.popped) return;
      const at = stack.indexOf(entry);
      if (at >= 0) stack.splice(at, 1);
      /* after the rest of this update's effects — a navigation that came with
         the close has pushed its own entry by then */
      queueMicrotask(() => {
        if (isOurs(history.state) && history.state.frOverlay === entry.key) {
          swallow++;
          history.back();
        }
      });
    };
  }, [open, name]);
}
