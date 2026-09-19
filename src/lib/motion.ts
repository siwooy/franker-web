/**
 * Whether this device should run the expensive decorative animations.
 *
 * The scribble skeleton animates `stroke-dashoffset` along a sixteen-segment
 * path at a 15px stroke. That is not a composited property: the browser
 * re-rasterises the whole path every frame, on the main thread, and the feed
 * shows two of them side by side before a single post has arrived. On a phone
 * that is the jankiest moment in the app, and it happens on first paint.
 *
 * So phones get the scribble without the drawing — still the marker
 * placeholder the design asks for, just not repainted sixty times a second.
 * Anyone who has asked for less motion gets the same, on any device.
 *
 * Read once, at module load: a phone does not become a desktop, and somebody
 * who wants calm does not want it re-litigated per render.
 */
function ask(query: string, fallback: boolean): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return fallback;
  return window.matchMedia(query).matches;
}

/** somebody has asked the system for less movement */
export const REDUCED_MOTION = ask('(prefers-reduced-motion: reduce)', false);

/** a pointer that can hover is a good enough proxy for "not a phone" */
const FINE_POINTER = ask('(hover: hover) and (pointer: fine)', true);

/** run the costly per-frame decoration? */
export const RICH_MOTION = FINE_POINTER && !REDUCED_MOTION;
