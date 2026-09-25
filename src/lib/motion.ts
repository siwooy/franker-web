import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

/**
 * How franker moves.
 *
 * One rule runs through all of it: the thing on screen is the thing that
 * moves. A post you wrote travels from the composer into the feed as your own
 * words; a reply goes from the reply box into the thread; a photo grows out of
 * the thumbnail you tapped and shrinks back into it. Nothing is a stand-in, and
 * nothing appears in one frame when it could arrive in twenty.
 *
 * Everything here is transform and opacity where it can be, so the compositor
 * does the work. The one exception is a slot opening or closing in a list —
 * that animates height, because the list around it has to make room — and it
 * is only ever one element at a time.
 */

function ask(query: string, fallback: boolean): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return fallback;
  return window.matchMedia(query).matches;
}

/**
 * Somebody has asked the system for less movement. Read once, at module load:
 * somebody who wants calm does not want it re-litigated per render.
 *
 * (There was a `richMotion()` here that turned the scribble skeleton off on
 * phones. It is gone: the draw-in is the design's signature loading state and a
 * phone that showed a frozen scribble instead looked broken. This is the only
 * thing that stops motion now, and it is a preference, not a guess.)
 */
export const REDUCED_MOTION = ask('(prefers-reduced-motion: reduce)', false);

/** the brand curve. franker has one, and everything that moves rides it */
export const CURVE = 'cubic-bezier(.5,.39,0,.96)';
/** the standard duration; a flight and a press are the two deliberate exceptions */
export const DUR = 350;

type PlayOptions = { delay?: number; easing?: string; fill?: FillMode };

/**
 * Web Animations, with the house defaults and nothing when motion is off.
 * The fill is `backwards` rather than `both`: an animation that held its last
 * frame forever would quietly override every later style change to the same
 * property. Callers end on the element's own resting value instead.
 */
export function play(
  el: Element | null | undefined,
  frames: Keyframe[],
  ms = DUR,
  o: PlayOptions = {},
): Animation | null {
  if (!el || REDUCED_MOTION || typeof el.animate !== 'function') return null;
  return el.animate(frames, {
    duration: ms,
    delay: o.delay || 0,
    easing: o.easing || CURVE,
    fill: o.fill || 'backwards',
  });
}

/* the box model an opening or closing slot has to take down to nothing */
const SLOT = ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth', 'marginTop', 'marginBottom'] as const;

function slotFrame(el: HTMLElement): Keyframe {
  const cs = getComputedStyle(el);
  const f: Keyframe = { height: `${el.getBoundingClientRect().height}px` };
  for (const k of SLOT) f[k] = cs[k];
  return f;
}
const EMPTY: Keyframe = Object.fromEntries([['height', '0px'], ...SLOT.map((k) => [k, '0px'])]);

/**
 * Hold `overflow: hidden` for the length of a slot animation, then give it
 * back. And `flex-shrink: 0` with it: clipping a flex item drops its automatic
 * minimum height to zero, so in a full flex column — a chat, which is always
 * full — the row was squeezed to nothing for the whole animation and then
 * snapped open at the end.
 */
function clipDuring(el: HTMLElement, a: Animation | null) {
  if (!a) return;
  const was = [el.style.overflow, el.style.flexShrink] as const;
  el.style.overflow = 'hidden';
  el.style.flexShrink = '0';
  const done = () => {
    el.style.overflow = was[0];
    el.style.flexShrink = was[1];
  };
  a.finished.then(done, done);
}

/** a new row in a list: the list makes room for it rather than jumping */
export function openSlot(el: HTMLElement | null, ms = DUR): Animation | null {
  if (!el) return null;
  const a = play(el, [EMPTY, slotFrame(el)], ms);
  clipDuring(el, a);
  return a;
}

/**
 * A row leaving a list: it folds away, and the promise resolves once it has,
 * which is when the caller actually removes it. `forwards` here on purpose —
 * the row has to stay folded for the frame between the animation ending and
 * React taking it out of the DOM.
 */
export function closeSlot(el: HTMLElement | null, ms = 260): Promise<void> {
  if (!el || REDUCED_MOTION) return Promise.resolve();
  el.style.overflow = 'hidden';
  el.style.flexShrink = '0';
  const a = play(el, [{ ...slotFrame(el), opacity: 1 }, { ...EMPTY, opacity: 0 }], ms, { fill: 'forwards' });
  return a ? a.finished.then(() => undefined, () => undefined) : Promise.resolve();
}

/** fades up from a few pixels off — the default way anything arrives */
export function rise(el: Element | null | undefined, o: { delay?: number; y?: number; ms?: number } = {}) {
  /* `translate`, not `transform`: it composes with whatever transform the
     element already has instead of replacing it for the length of the run */
  return play(el, [{ opacity: 0, translate: `0 ${o.y ?? 8}px` }, { opacity: 1, translate: '0 0' }], o.ms ?? DUR, {
    delay: o.delay,
  });
}

/** the little overshoot a like or a boost gets when it turns on */
export function pop(el: Element | null | undefined) {
  return play(
    el,
    [{ scale: 1 }, { scale: 1.28, offset: 0.35 }, { scale: 0.94, offset: 0.7 }, { scale: 1 }],
    420,
    { easing: 'cubic-bezier(.3,0,.3,1)' },
  );
}

/* ================================================================
   arrivals
   The store knows when something is new — it made it, or the server just
   handed it over. The component that draws it knows where it is. This is the
   note passed between them: an id, and when it arrived. A row that mounts
   within the window animates in; one that mounts later (the post that came in
   while you were on another screen) just is there.
   ================================================================ */

const arrivals = new Map<string, number>();
const ARRIVAL_WINDOW = 1600;

export function markArrived(ids: Iterable<string>) {
  const at = Date.now();
  for (const id of ids) arrivals.set(id, at);
  /* nothing needs the stale ones; keep the map from growing all session */
  if (arrivals.size > 200) {
    for (const [id, t] of arrivals) if (at - t > ARRIVAL_WINDOW) arrivals.delete(id);
  }
}

function isArriving(id: string): boolean {
  const t = arrivals.get(id);
  return t !== undefined && Date.now() - t < ARRIVAL_WINDOW;
}

/* ================================================================
   flights
   Before an action clears the box you typed in, the component `arm`s a
   flight: where the words were, what they looked like, what they said. When
   the new row mounts it `land`s the flight on its own text. Two copies travel
   the same path — the words as you typed them, fading out, and the words as
   they will sit in the post, fading in — so the type changes size and wrap
   without anything visibly reflowing. That is the shared-element trick every
   good native app uses, done with two absolutely positioned divs.
   ================================================================ */

type Snapshot = {
  rect: DOMRect;
  text: string;
  style: Partial<CSSStyleDeclaration>;
  padL: number;
  padT: number;
  scrollTop: number;
  scrollLeft: number;
  at: number;
};

const armed = new Map<string, Snapshot>();
const FLIGHT_WINDOW = 1200;
const FLIGHT = 480;

const TYPE = ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'color', 'textAlign'] as const;

/**
 * Remember what is in `el` right now, before the action that empties it.
 * Keyed by a kind — 'post', 'comment:<post>', 'msg:<thread>' — because the id
 * of the thing being made does not exist yet when you press the button.
 */
export function arm(kind: string, el: HTMLInputElement | HTMLTextAreaElement | null) {
  if (!el || REDUCED_MOTION) return;
  const text = el.value.trim();
  if (!text) return;
  /* the box empties the moment the post takes its words, and its placeholder
     would print itself under the departing text; it waits until they have gone */
  el.dataset.flying = '1';
  window.setTimeout(() => delete el.dataset.flying, FLIGHT * 0.55);
  const cs = getComputedStyle(el);
  const style: Partial<CSSStyleDeclaration> = {};
  for (const k of TYPE) style[k] = cs[k];
  style.padding = cs.padding;
  style.whiteSpace = el instanceof HTMLTextAreaElement ? 'pre-wrap' : 'pre';
  style.overflowWrap = 'break-word';
  armed.set(kind, {
    rect: el.getBoundingClientRect(),
    text: el.value,
    style,
    padL: parseFloat(cs.paddingLeft) || 0,
    padT: parseFloat(cs.paddingTop) || 0,
    scrollTop: el.scrollTop,
    scrollLeft: el.scrollLeft,
    at: Date.now(),
  });
}

let layer: HTMLDivElement | null = null;
function flightLayer(): HTMLDivElement {
  if (layer && layer.isConnected) return layer;
  layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  Object.assign(layer.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '90' });
  document.body.appendChild(layer);
  return layer;
}

/**
 * Fly the armed words for `kind` onto `target`, if there are any and they are
 * recent. Measures `target` synchronously, so call it before starting anything
 * that moves the target's box (an opening slot starts at zero height). Returns
 * whether a flight took off; the caller animates the rest of the row either
 * way, a little differently.
 */
export function land(kind: string, target: HTMLElement | null, type?: HTMLElement | null): boolean {
  const s = armed.get(kind);
  if (!s) return false;
  armed.delete(kind);
  if (!target || Date.now() - s.at > FLIGHT_WINDOW || REDUCED_MOTION) return false;
  const to = target.getBoundingClientRect();
  if (!to.width || !s.rect.width) return false;
  const tcs = getComputedStyle(target);
  /* the type size to scale between: the target's own, or the words inside it when
     the target is a box around them (a chat bubble travels as a bubble) */
  const typeSize = parseFloat(getComputedStyle(type || target).fontSize) || 16;
  const k = (parseFloat(String(s.style.fontSize)) || 16) / typeSize;

  /* where the first letter sits, in each place */
  const sx = s.rect.left + s.padL;
  const sy = s.rect.top + s.padT;
  const tx = to.left + (parseFloat(tcs.paddingLeft) || 0);
  const ty = to.top + (parseFloat(tcs.paddingTop) || 0);
  const dx = tx - sx;
  const dy = ty - sy;
  /* a small lift in the middle, so it travels in an arc and not a ruled line */
  const lift = Math.min(14, Math.abs(dy) * 0.12);

  const box = flightLayer();

  /* the words as you typed them */
  const from = document.createElement('div');
  Object.assign(from.style, s.style, {
    position: 'absolute',
    left: `${s.rect.left}px`,
    top: `${s.rect.top}px`,
    width: `${s.rect.width}px`,
    height: `${s.rect.height}px`,
    margin: '0',
    boxSizing: 'border-box',
    overflow: 'hidden',
    transformOrigin: `${s.padL}px ${s.padT}px`,
  });
  const words = document.createElement('div');
  words.textContent = s.text;
  words.style.transform = `translate(${-s.scrollLeft}px, ${-s.scrollTop}px)`;
  from.appendChild(words);

  /* the words as they will sit where they are going */
  const into = target.cloneNode(true) as HTMLElement;
  into.removeAttribute('id');
  const carry = ['whiteSpace', 'overflowWrap', 'wordBreak', 'textWrap', 'padding', ...TYPE] as const;
  for (const p of carry) (into.style as unknown as Record<string, string>)[p] = (tcs as unknown as Record<string, string>)[p];
  Object.assign(into.style, {
    position: 'absolute',
    left: `${to.left}px`,
    top: `${to.top}px`,
    width: `${to.width}px`,
    margin: '0',
    boxSizing: 'border-box',
    opacity: '1',
    transformOrigin: `${parseFloat(tcs.paddingLeft) || 0}px ${parseFloat(tcs.paddingTop) || 0}px`,
  });

  box.append(from, into);
  target.style.opacity = '0';

  const path = (x: number, y: number, scale: number, back: boolean): Keyframe[] => {
    const at = (t: number) => `translate(${x * t}px, ${y * t - lift * Math.sin(Math.PI * t)}px) scale(${1 + (scale - 1) * t})`;
    const frames = [0, 0.45, 1].map((t) => ({ transform: at(back ? 1 - t : t), offset: t }));
    return frames;
  };

  const timing = { duration: FLIGHT, easing: CURVE };
  const a = from.animate(path(dx, dy, 1 / k, false), timing);
  into.animate(path(-dx, -dy, k, true), timing);
  /* The handover is short and early. The two copies wrap differently — the
     box you typed in is wider and its type bigger — so the longer both are
     visible, the more it reads as two paragraphs ghosting over each other.
     The words have become the post's words by the first third of the trip. */
  from.animate([{ opacity: 1 }, { opacity: 1, offset: 0.06 }, { opacity: 0, offset: 0.32 }, { opacity: 0 }], {
    duration: FLIGHT,
    fill: 'forwards',
  });
  into.animate([{ opacity: 0 }, { opacity: 0, offset: 0.08 }, { opacity: 1, offset: 0.34 }, { opacity: 1 }], {
    duration: FLIGHT,
  });

  const done = () => {
    target.style.opacity = '';
    from.remove();
    into.remove();
  };
  a.finished.then(done, done);
  return true;
}

/* rows that already ran their entrance — react's strict mode runs a layout
   effect twice on the same node, and an entrance must not run twice */
const entered = new WeakSet<Element>();

/**
 * The entrance for one row of a list. If the store says `id` just arrived, the
 * row opens a slot for itself; if words were armed for `flight.kind`, they land
 * on `flight.text()` as it does. Mount-only: re-renders never replay it.
 */
export function useArrival(
  id: string,
  ref: RefObject<HTMLElement | null>,
  flight?: { kind: string; text: () => HTMLElement | null; type?: () => HTMLElement | null },
) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || entered.has(el) || !isArriving(id)) return;
    entered.add(el);
    /* measure the landing spot before the slot starts at zero height */
    const flew = flight ? land(flight.kind, flight.text(), flight.type?.()) : false;
    openSlot(el);
    /* the words get there first and the post forms around them: the name,
       the avatar and the actions fade in as the words settle, so the words
       are never seen sliding through a header that is already drawn */
    if (flew) play(el, [{ opacity: 0 }, { opacity: 1 }], 240, { delay: 290 });
    else rise(el, { y: -10, delay: 40 });
    // mount only, on purpose
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/* ================================================================
   a picture, opened
   The thumbnail you tapped is where the full-size picture grows from, and
   where it shrinks back to. Thumbnails carry `data-media="<item id>"` so the
   lightbox can find the one to return to, even after stepping to another.
   ================================================================ */

export type MediaOrigin = { rect: DOMRect; nw: number; nh: number; radius: string };

const mediaFrom = new Map<string, MediaOrigin & { at: number }>();

function originOf(el: HTMLElement): MediaOrigin | null {
  const img = el.querySelector('img');
  if (!img || !img.naturalWidth) return null;
  return {
    rect: el.getBoundingClientRect(),
    nw: img.naturalWidth,
    nh: img.naturalHeight,
    radius: getComputedStyle(el).borderRadius,
  };
}

/** call as the thumbnail is tapped, before the lightbox opens */
export function armMedia(id: string, el: HTMLElement | null) {
  const o = el && !REDUCED_MOTION ? originOf(el) : null;
  if (o) mediaFrom.set(id, { ...o, at: Date.now() });
}

/** where the picture that is opening came from, if it came from a tap just now */
export function takeMedia(id: string): MediaOrigin | null {
  const o = mediaFrom.get(id);
  mediaFrom.delete(id);
  return o && Date.now() - o.at < 1000 ? o : null;
}

/** the thumbnail for `id`, if one is on screen right now to return to */
export function findMedia(id: string): MediaOrigin | null {
  if (REDUCED_MOTION) return null;
  for (const el of document.querySelectorAll<HTMLElement>(`[data-media="${CSS.escape(id)}"]`)) {
    const o = originOf(el);
    if (!o) continue;
    const r = o.rect;
    if (r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth) return o;
  }
  return null;
}

/**
 * Take the thumbnails for `id` off the page while the full picture is out of
 * them — it bounces a little past the thumbnail's edges on the way home, and
 * the copy left behind would show round it. Returns the way to put them back.
 */
export function hideMedia(id: string): () => void {
  /* the whole box, not just its picture: an empty outline sitting still while
     the picture bounces in front of it reads as two things, not one */
  const boxes = [...document.querySelectorAll<HTMLElement>(`[data-media="${CSS.escape(id)}"]`)];
  for (const box of boxes) box.style.visibility = 'hidden';
  return () => {
    for (const box of boxes) {
      box.style.visibility = '';
      /* the picture is back where it lives the instant it lands; the outline
         draws itself in around it just after */
      if (REDUCED_MOTION) continue;
      const cs = getComputedStyle(box);
      const frames: Keyframe[] = [{}, {}];
      if (parseFloat(cs.borderTopWidth)) {
        frames[0].borderColor = 'transparent';
        frames[1].borderColor = cs.borderTopColor;
      }
      if (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth)) {
        frames[0].outlineColor = 'transparent';
        frames[1].outlineColor = cs.outlineColor;
      }
      if (Object.keys(frames[0]).length) box.animate(frames, { duration: 220, easing: CURVE });
    }
  };
}

/* ================================================================
   overlays
   Something that closes has to stay on screen long enough to be seen leaving.
   `usePresence` keeps it mounted for the exit; `useSticky` keeps the last
   thing it showed, because by the time it is leaving the store has already
   forgotten what that was.
   ================================================================ */

export function usePresence(open: boolean, ms = 240): { mounted: boolean; leaving: boolean } {
  const [mounted, setMounted] = useState(open);
  /* every post card carries a closed menu; one that was never open has no
     exit to wait for and should not be scheduling one */
  const shown = useRef(open);
  useLayoutEffect(() => {
    if (open) {
      shown.current = true;
      setMounted(true);
      return;
    }
    if (!shown.current) return;
    const gone = () => {
      shown.current = false;
      setMounted(false);
    };
    if (REDUCED_MOTION) {
      gone();
      return;
    }
    const t = window.setTimeout(gone, ms);
    return () => window.clearTimeout(t);
  }, [open, ms]);
  return { mounted: open || mounted, leaving: !open && mounted };
}

/** the last value that was not empty */
export function useSticky<T>(value: T): T {
  const last = useRef(value);
  if (value !== null && value !== undefined && value !== false) last.current = value;
  return last.current;
}

/* ================================================================
   navigation
   ================================================================ */

let wentBack = false;
/** the next screen change is a step back: the store says so on goBack and popstate */
export function noteBack() {
  wentBack = true;
}
export function takeBack(): boolean {
  const b = wentBack;
  wentBack = false;
  return b;
}

let scroller: HTMLElement | null = null;
/** the middle column, which is the only thing in franker that scrolls a screen */
export function setScroller(el: HTMLElement | null) {
  scroller = el;
}
export function getScroller(): HTMLElement | null {
  return scroller;
}
/** tapping the tab you are already on takes you back to the top of it */
export function scrollToTop() {
  scroller?.scrollTo({ top: 0, behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
}

/* ================================================================
   press
   Every button gives under a finger. One delegated listener rather than a
   prop on every button: there are a few hundred of them, and a press that some
   buttons have and others do not is worse than none. `scale` rather than
   `transform`, so an icon rotated with an inline transform keeps its angle.
   ================================================================ */

export function installPress() {
  if (typeof document === 'undefined' || REDUCED_MOTION) return;
  let held: { el: HTMLElement; a: Animation; s: number } | null = null;

  const release = () => {
    if (!held) return;
    const { el, a, s } = held;
    held = null;
    el.animate([{ scale: s }, { scale: 1 }], { duration: DUR, easing: CURVE });
    a.cancel();
  };

  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0) return;
      const el = (e.target as Element | null)?.closest?.('button, [role="button"], a[href]') as HTMLElement | null;
      if (!el || el.closest('[data-no-press]') || (el as HTMLButtonElement).disabled) return;
      const r = el.getBoundingClientRect();
      /* a fixed few pixels of give, not a fixed percentage: 6% of a 44px icon
         is a press, 6% of a full-width button is a lurch */
      const s = Math.max(0.94, 1 - 5 / Math.max(r.width, r.height, 1));
      release();
      const a = el.animate([{ scale: 1 }, { scale: s }], {
        duration: 110,
        easing: 'cubic-bezier(.3,0,.3,1)',
        fill: 'forwards',
      });
      held = { el, a, s };
    },
    { passive: true },
  );
  for (const type of ['pointerup', 'pointercancel', 'dragstart'] as const) {
    document.addEventListener(type, release, { passive: true });
  }
  /* a finger that slides off a button is not pressing it any more */
  document.addEventListener(
    'pointermove',
    (e) => {
      if (!held) return;
      const r = held.el.getBoundingClientRect();
      const out = e.clientX < r.left - 12 || e.clientX > r.right + 12 || e.clientY < r.top - 12 || e.clientY > r.bottom + 12;
      if (out) release();
    },
    { passive: true },
  );
}
