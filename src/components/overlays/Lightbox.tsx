import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { flushSync } from 'react-dom';
import { Icon } from '@/components/icons/Icon';
import { PhotoFill, VideoPoster, VideoStage } from '@/components/feed/Media';
import { Avatar } from '@/components/primitives/Avatar';
import { Count } from '@/components/primitives/Count';
import type { MediaRef } from '@/data/types';
import { names, since } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { EDGE, picture, warmFull } from '@/lib/images';
import { CURVE, REDUCED_MOTION, bounceMedia, findMedia, hideMedia, pop, takeMedia, type MediaOrigin } from '@/lib/motion';
import { SPRINGS, Springs, springPath, type SpringConfig } from '@/lib/spring';
import { clubById, mediaList, personById, useFranker } from '@/state/store';
import { C, EASE } from '@/styles/theme';

/** on black, only two values read: the page grey and a dimmer version of it */
const ON_BLACK = C.page;
const ON_BLACK_QUIET = 'rgba(233,233,233,.66)';

/** the black between one picture and the next while you swipe */
const GAP = 24;
/** how far in a picture will go, as a multiple of fitting the screen */
const MAX_ZOOM = 4;
/** where a double tap takes it */
const TAP_ZOOM = 2.5;

type Crop = { x: number; y: number; s: number; top: number; right: number; bottom: number; left: number; radii: number[] };

/**
 * Where a picture drawn `contain` inside `box` would sit if it were instead the
 * thumbnail at `o`: the translate and scale that put it there, and the insets
 * that crop it to the thumbnail's `cover`. At crop 1 the picture is the
 * thumbnail; at crop 0, with no transform, it is the full screen.
 */
function cropFor(box: DOMRect, o: MediaOrigin): Crop {
  const fit = Math.min(box.width / o.nw, box.height / o.nh);
  const w = o.nw * fit;
  const h = o.nh * fit;
  const fx = (box.width - w) / 2;
  const fy = (box.height - h) / 2;
  /* cover: scaled until the thumbnail is filled, the overflow clipped away */
  const s = Math.max(o.rect.width / w, o.rect.height / h);
  const vw = o.rect.width / s;
  const vh = o.rect.height / s;
  const top = fy + (h - vh) / 2;
  const left = fx + (w - vw) / 2;
  const radii = (o.radius || '0px')
    .split('/')[0]
    .trim()
    .split(/\s+/)
    .map((r) => parseFloat(r) || 0);
  while (radii.length < 4) radii.push(radii[radii.length % Math.max(1, radii.length)] || 0);
  return {
    x: o.rect.left + o.rect.width / 2 - (box.left + box.width / 2),
    y: o.rect.top + o.rect.height / 2 - (box.top + box.height / 2),
    s,
    top,
    right: box.width - left - vw,
    bottom: box.height - top - vh,
    left,
    radii: radii.slice(0, 4),
  };
}

/** past an edge, a drag gives a third as much — the rubber band */
const band = (v: number, max: number) => {
  const a = Math.abs(v);
  return a <= max ? v : Math.sign(v) * (max + (a - max) * 0.35);
};
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

type Pose = { px: number; x: number; y: number; s: number; c: number; o: number; shade: number };
const REST: Pose = { px: 0, x: 0, y: 0, s: 1, c: 0, o: 1, shade: 1 };

type Gesture = {
  mode: 'undecided' | 'page' | 'dismiss' | 'pan' | 'pinch';
  /* where the finger (or the midpoint of two) started, and the pose then */
  sx: number;
  sy: number;
  base: Pose;
  /* pinch: the distance between the fingers, and the point under them */
  d0: number;
  mx: number;
  my: number;
  /* the last few positions, for the speed it is let go at */
  trail: { x: number; y: number; t: number }[];
  captured: boolean;
  /** the furthest it has been from where it started: under 8px, it was a tap */
  moved: number;
};

/**
 * A picture, at the size of the screen — built the way Threads builds it.
 *
 * It grows out of the thumbnail you tapped, straight to full size with no
 * overshoot, and flies home the same way — where the thumbnail catches it,
 * squashing and rebounding, outline and all. Everything under a finger
 * follows the finger and is thrown with the speed it was let go at:
 *
 *  - drag down (or anywhere) and the picture comes with you, shrinking and
 *    thinning the black; let go fast or far and it flies back into its
 *    thumbnail, otherwise it springs back to full size.
 *  - swipe sideways and the neighbouring picture is right there, 24px away,
 *    already loaded; let go and the pager springs to whichever one you meant.
 *  - pinch to zoom around your fingers (up to four times), drag to pan with a
 *    rubber band at the edges and a flick that carries, double tap to zoom in
 *    where you tapped and again to come back out. On a trackpad, pinch works
 *    the same way; the wheel pans a zoomed picture.
 *
 * All of it is springs (lib/spring) writing transforms straight to the
 * elements — no re-render per frame, and any motion can be caught mid-flight
 * by the next touch and carries on from wherever it was.
 */
export function Lightbox() {
  const { data, ui, actions, vw } = useFranker();
  const open = ui.lightbox !== null;
  const phone = vw < 720;
  const [bare, setBare] = useState(false);
  /* the chrome steps aside while the picture is being dragged away */
  const [hush, setHush] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const shadeRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const crop = useRef<Crop | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const closing = useRef(false);
  const lastTap = useRef<{ t: number; x: number; y: number } | null>(null);
  const tapTimer = useRef(0);
  const wheelTimer = useRef(0);
  /* the thumbnail taken off the page while its picture is out of it */
  const away = useRef<(() => void) | null>(null);
  const hideThumb = (id: string) => {
    away.current?.();
    away.current = hideMedia(id);
  };
  const showThumb = () => {
    away.current?.();
    away.current = null;
  };

  const springs = useRef<Springs<keyof Pose> | null>(null);
  if (!springs.current) {
    springs.current = new Springs<keyof Pose>(
      { ...REST },
      (v) => {
        const strip = stripRef.current;
        const stage = stageRef.current;
        const shade = shadeRef.current;
        if (strip) strip.style.transform = `translate3d(${v.px}px, 0, 0)`;
        if (shade) shade.style.opacity = String(clamp(v.shade, 0, 1));
        const inner = innerRef.current;
        if (!stage || !inner) return;
        /* The crop to the thumbnail's shape is done with two transforms, not
           a clip-path. The frame is scaled to the cropped box (unevenly, if
           the thumbnail is a different shape from the picture) and clips with
           overflow; the picture inside it is scaled by the inverse, so it
           comes out evenly scaled by `s`. Both are handed to the compositor
           as they are. A clip-path that changes every frame has to be painted
           again every frame, and on a phone that was the stutter. */
        const W = window.innerWidth;
        const H = window.innerHeight;
        const g = crop.current;
        const k = g ? clamp(v.c, 0, 1) : 0;
        const L = g ? g.left * k : 0;
        const T = g ? g.top * k : 0;
        const rw = Math.max(1, W - L - (g ? g.right * k : 0));
        const rh = Math.max(1, H - T - (g ? g.bottom * k : 0));
        const sx = (v.s * rw) / W;
        const sy = (v.s * rh) / H;
        const tx = v.s * (L - W / 2) + W / 2 + v.x;
        const ty = v.s * (T - H / 2) + H / 2 + v.y;
        stage.style.willChange = 'transform';
        inner.style.willChange = 'transform';
        stage.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${sx}, ${sy})`;
        inner.style.transform =
          k > 0.0005 ? `translate3d(${(-L * W) / rw}px, ${(-T * H) / rh}px, 0) scale(${W / rw}, ${H / rh})` : '';
        stage.style.borderRadius =
          g && k > 0.0005
            ? `${g.radii.map((r) => `${(r * k) / sx}px`).join(' ')} / ${g.radii.map((r) => `${(r * k) / sy}px`).join(' ')}`
            : '';
        stage.style.opacity = String(clamp(v.o, 0, 1));
      },
      { px: 1.5, x: 1, y: 1, s: 0.001, c: 0.002, o: 0.01, shade: 0.01 },
    );
  }
  const sp = springs.current;
  /* At rest the picture drops its layer hint, so a zoomed picture is painted
     again at the size it is shown instead of staying the blurred enlargement of
     its full-screen self. */
  sp.idle = () => {
    if (gesture.current) return;
    if (stageRef.current) stageRef.current.style.willChange = '';
    if (innerRef.current) innerRef.current.style.willChange = '';
  };

  const source = ui.lbList.length ? ui.lbList : mediaList(data);
  const count = source.length;
  const at = open && count ? (((ui.lightbox as number) % count) + count) % count : 0;
  const item = open && count ? source[at] : null;
  const many = count > 1;
  const nth = (d: number) => source[(((at + d) % count) + count) % count];

  /** a spring, or with reduced motion simply the end of it */
  const go = (to: Partial<Pose>, cfg: SpringConfig, vel?: Partial<Pose>, done?: () => void) => {
    if (REDUCED_MOTION) {
      sp.stop();
      sp.set(to);
      done?.();
      return;
    }
    sp.to(to, cfg, vel, done);
  };

  /* the screen, and the size the current picture fills of it at scale 1 */
  const frame = () => {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const img = innerRef.current?.querySelector('img');
    const nw = img?.naturalWidth || W;
    const nh = img?.naturalHeight || H;
    const fit = Math.min(W / nw, H / nh);
    return { W, H, w: nw * fit, h: nh * fit };
  };
  /* how far a picture at scale s can be moved before its edge leaves the screen's */
  const bounds = (s: number) => {
    const f = frame();
    return { mx: Math.max(0, (f.w * s - f.W) / 2), my: Math.max(0, (f.h * s - f.H) / 2) };
  };

  /* Out: back into its thumbnail when there is one on screen, from wherever
     the picture is and at whatever speed it was thrown; otherwise it shrinks
     away into the black. */
  const close = (vel?: Partial<Pose>) => {
    if (closing.current) return;
    const root = rootRef.current;
    if (!item || !root || REDUCED_MOTION) {
      actions.closeLightbox();
      return;
    }
    closing.current = true;
    setBare(true);
    window.clearTimeout(tapTimer.current);
    const home = item.kind === 'photo' ? findMedia(item.itemId) : null;
    const finish = (landing?: string) => () => {
      closing.current = false;
      /* unmounted in this same frame, so the thumbnail is never two places */
      flushSync(() => actions.closeLightbox());
      showThumb();
      /* The picture flies home straight and the thumbnail takes the landing:
         the whole box, outline and all, squashes under it and rebounds. A
         bounce played on the flying copy alone left the empty frame sitting
         still behind it. A harder throw lands harder. */
      if (landing) {
        const speed = Math.hypot(vel?.x || 0, vel?.y || 0);
        const hit = 1 + Math.min(1, speed / 2500) * 1.2;
        bounceMedia(landing, springPath(1, 1, -hit, SPRINGS.land));
      }
    };
    if (home) {
      const g = cropFor(root.getBoundingClientRect(), home);
      crop.current = g;
      hideThumb(item.itemId);
      go({ px: 0, x: g.x, y: g.y, s: g.s, c: 1, o: 1, shade: 0 }, SPRINGS.close, vel, finish(item.itemId));
    } else {
      showThumb();
      go({ px: 0, s: 0.86, o: 0, shade: 0 }, SPRINGS.close, vel, finish());
    }
  };
  const closeNow = useRef(close);
  closeNow.current = close;

  /* From one picture to the next: the pager springs a whole screen over, and
     only once it is there does the list move on — the neighbour that slides in
     is the same element, already loaded, simply re-labelled as the current
     one, and the pager is put back to zero in the same frame. */
  const page = (dir: number, vel?: number) => {
    const W = frame().W;
    const settleZoom = sp.v.s !== 1 || sp.v.x !== 0 || sp.v.y !== 0;
    if (settleZoom) go({ x: 0, y: 0, s: 1 }, SPRINGS.zoom);
    go({ px: -dir * (W + GAP) }, SPRINGS.page, vel === undefined ? undefined : { px: vel }, () => {
      /* the picture leaving keeps no transform of its own */
      for (const el of [stageRef.current, innerRef.current]) {
        if (!el) continue;
        el.style.transform = '';
        el.style.borderRadius = '';
        el.style.willChange = '';
      }
      flushSync(() => actions.stepLightbox(dir, count));
      sp.set({ px: 0, x: 0, y: 0, s: 1, c: 0, o: 1 });
    });
  };
  const pageNow = useRef(page);
  pageNow.current = page;

  useEffect(() => {
    if (!open) return;
    setBare(false);
    setHush(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeNow.current();
      if (e.key === 'ArrowLeft' && count > 1) pageNow.current(-1);
      if (e.key === 'ArrowRight' && count > 1) pageNow.current(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, count]);

  /* In: out of the thumbnail when there is one to come out of. */
  const opened = useRef(false);
  useLayoutEffect(() => {
    if (!open || !item) {
      opened.current = false;
      crop.current = null;
      showThumb();
      return;
    }
    if (opened.current) return;
    opened.current = true;
    closing.current = false;
    const root = rootRef.current;
    const from = item.kind === 'photo' ? takeMedia(item.itemId) : null;
    if (from && root) {
      const g = cropFor(root.getBoundingClientRect(), from);
      crop.current = g;
      hideThumb(item.itemId);
      sp.set({ px: 0, x: g.x, y: g.y, s: g.s, c: 1, o: 1, shade: 0 });
      go({ x: 0, y: 0, s: 1, c: 0, shade: 1 }, SPRINGS.open, undefined, showThumb);
    } else {
      crop.current = null;
      sp.set({ px: 0, x: 0, y: 0, s: 0.9, c: 0, o: 0, shade: 0 });
      go({ s: 1, o: 1, shade: 1 }, SPRINGS.open);
    }
    // the item at the moment it opened
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => () => sp.stop(), [sp]);

  /* A trackpad pinch arrives as a wheel with ctrl held, and left alone the
     browser would zoom the whole page with it. React's wheel listener is
     passive and cannot stop that, so this one is attached by hand. */
  const wheelNow = useRef<(e: globalThis.WheelEvent) => void>(() => undefined);
  useEffect(() => {
    const view = viewRef.current;
    if (!open || !view) return;
    const on = (e: globalThis.WheelEvent) => wheelNow.current(e);
    /* Two fingers on a phone: `touch-action: none` should keep the browser
       out of it, and Chrome listens. Safari also zooms the whole page on a
       pinch unless the touch itself is refused, and then cancels the pointers
       mid-gesture — which is the pinch that half worked. */
    const hold = (e: TouchEvent) => {
      if (e.touches.length > 1) e.preventDefault();
    };
    const refuse = (e: Event) => e.preventDefault();
    view.addEventListener('wheel', on, { passive: false });
    view.addEventListener('touchstart', hold, { passive: false });
    view.addEventListener('touchmove', hold, { passive: false });
    view.addEventListener('gesturestart', refuse, { passive: false });
    view.addEventListener('gesturechange', refuse, { passive: false });
    return () => {
      view.removeEventListener('wheel', on);
      view.removeEventListener('touchstart', hold);
      view.removeEventListener('touchmove', hold);
      view.removeEventListener('gesturestart', refuse);
      view.removeEventListener('gesturechange', refuse);
    };
  }, [open]);

  /* the pictures either side are fetched and decoded while this one is looked
     at, so a swipe lands on a picture that is already there */
  useEffect(() => {
    if (!open || count < 2) return;
    for (const d of [1, -1]) {
      const next = nth(d);
      if (next?.kind !== 'photo' || !next.fileId) continue;
      picture(next.fileId, EDGE.feed).catch(() => undefined);
      warmFull(next.fileId);
    }
    // the list is read through at and count
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, at, count]);

  if (!open || !item) return null;

  const post = data.posts.find((p) => p.id === item.postId);
  const club = clubById(data, item.clubId);
  const stop = (e: MouseEvent) => e.stopPropagation();
  const my = data.meId || '';
  const liked = !!post?.likes.includes(my);
  const boosted = !!post?.boosts.includes(my);

  /* ---------------- the hand ---------------- */

  /* the viewer is fixed over the whole window, so its middle is the window's —
     read without asking the layout, which a pinch would otherwise do every
     time a finger moved */
  const center = () => ({ cx: window.innerWidth / 2, cy: window.innerHeight / 2 });

  /** zoom to `s` keeping the point under (fx, fy) — screen coordinates — still */
  const zoomAt = (s: number, fx: number, fy: number, base: Pose) => {
    const { cx, cy } = center();
    const ox = fx - cx;
    const oy = fy - cy;
    return { s, x: ox - (ox - base.x) * (s / base.s), y: oy - (oy - base.y) * (s / base.s) };
  };

  const toggleZoom = (fx: number, fy: number) => {
    if (item.kind !== 'photo') return;
    if (sp.v.s > 1.01) {
      go({ s: 1, x: 0, y: 0 }, SPRINGS.zoom);
      return;
    }
    const z = zoomAt(TAP_ZOOM, fx, fy, { ...REST });
    const b = bounds(TAP_ZOOM);
    go({ s: TAP_ZOOM, x: clamp(z.x, -b.mx, b.mx), y: clamp(z.y, -b.my, b.my) }, SPRINGS.zoom);
  };

  const velocity = (g: Gesture) => {
    const t = g.trail;
    if (t.length < 2) return { vx: 0, vy: 0 };
    const last = t[t.length - 1];
    let first = t[0];
    for (const p of t) if (last.t - p.t <= 80) {
      first = p;
      break;
    }
    const dt = Math.max(1, last.t - first.t) / 1000;
    return { vx: (last.x - first.x) / dt, vy: (last.y - first.y) / dt };
  };

  const spread = () => {
    const [a, b] = [...pointers.current.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  };

  const begin = (mode: Gesture['mode'], x: number, y: number): Gesture => ({
    mode,
    sx: x,
    sy: y,
    base: { ...sp.v },
    d0: 1,
    mx: x,
    my: y,
    trail: [{ x, y, t: performance.now() }],
    captured: false,
    moved: 0,
  });

  const down = (e: PointerEvent) => {
    if (closing.current) return;
    /* the clip's own controls keep their taps */
    if ((e.target as Element).closest('button, video, input')) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    /* whatever was moving is caught where it is */
    sp.stop();
    if (pointers.current.size === 2 && item.kind === 'photo') {
      const { d, mx, my } = spread();
      if (sp.v.shade < 1) sp.set({ shade: 1 });
      const g = begin('pinch', mx, my);
      g.d0 = d;
      gesture.current = g;
      setHush(false);
      return;
    }
    if (pointers.current.size === 1) {
      gesture.current = begin(sp.v.s > 1.01 ? 'pan' : 'undecided', e.clientX, e.clientY);
    }
  };

  const move = (e: PointerEvent) => {
    const g = gesture.current;
    if (!g || !pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const now = performance.now();

    if (g.mode === 'pinch') {
      if (pointers.current.size < 2) return;
      const { d, mx, my } = spread();
      g.trail.push({ x: mx, y: my, t: now });
      if (g.trail.length > 8) g.trail.shift();
      /* past the limits it still gives, just less */
      let s = g.base.s * (d / g.d0);
      if (s > MAX_ZOOM) s = MAX_ZOOM + (s - MAX_ZOOM) * 0.3;
      if (s < 1) s = 1 - (1 - s) * 0.45;
      const z = zoomAt(s, g.mx, g.my, g.base);
      sp.set({ s, x: z.x + (mx - g.mx), y: z.y + (my - g.my) });
      return;
    }

    const dx = e.clientX - g.sx;
    const dy = e.clientY - g.sy;
    g.trail.push({ x: e.clientX, y: e.clientY, t: now });
    if (g.trail.length > 8) g.trail.shift();
    g.moved = Math.max(g.moved, Math.hypot(dx, dy));
    /* a zoomed picture only starts panning once the finger has really moved,
       so a double tap on it still reads as a double tap */
    if (g.mode === 'pan' && g.moved < 8) return;

    if (g.mode === 'undecided') {
      if (Math.hypot(dx, dy) < 8) return;
      g.mode = Math.abs(dx) > Math.abs(dy) && many ? 'page' : 'dismiss';
      if (g.mode === 'dismiss') setHush(true);
      window.clearTimeout(tapTimer.current);
      lastTap.current = null;
    }
    if (!g.captured) {
      viewRef.current?.setPointerCapture(e.pointerId);
      g.captured = true;
    }

    if (g.mode === 'page') {
      sp.set({ px: g.base.px + dx });
    } else if (g.mode === 'pan') {
      const b = bounds(g.base.s);
      sp.set({ x: band(g.base.x + dx, b.mx), y: band(g.base.y + dy, b.my) });
    } else if (g.mode === 'dismiss') {
      /* it comes with you in any direction, shrinking the further it goes
         and letting the page show through */
      const far = Math.min(1, Math.hypot(dx, dy * 1.2) / (frame().H * 0.75));
      sp.set({ x: dx, y: dy, s: 1 - far * 0.32, shade: 1 - far * 1.15 });
    }
  };

  const up = (e: PointerEvent) => {
    const g = gesture.current;
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.delete(e.pointerId);
    if (!g) return;

    /* one finger lifted off a pinch: the other one carries on as a pan */
    if (g.mode === 'pinch' && pointers.current.size === 1) {
      const [p] = [...pointers.current.values()];
      const next = begin('pan', p.x, p.y);
      /* the end of a pinch is never a tap */
      next.moved = Infinity;
      gesture.current = next;
      return;
    }
    if (pointers.current.size > 0) return;
    gesture.current = null;
    const { vx, vy } = velocity(g);

    if (g.mode === 'undecided' || (g.mode === 'pan' && g.moved < 8)) {
      /* a tap: one puts the chrome away, two in quick succession zoom */
      const now = performance.now();
      const prev = lastTap.current;
      if (prev && now - prev.t < 280 && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 36) {
        window.clearTimeout(tapTimer.current);
        lastTap.current = null;
        toggleZoom(e.clientX, e.clientY);
        return;
      }
      lastTap.current = { t: now, x: e.clientX, y: e.clientY };
      window.clearTimeout(tapTimer.current);
      tapTimer.current = window.setTimeout(() => {
        lastTap.current = null;
        setBare((v) => !v);
      }, 280);
      return;
    }

    if (g.mode === 'page') {
      const W = frame().W;
      const dx = sp.v.px;
      const dir = dx < -W * 0.2 || vx < -450 ? 1 : dx > W * 0.2 || vx > 450 ? -1 : 0;
      if (dir) page(dir, vx);
      else go({ px: 0, c: 0, o: 1, shade: 1 }, SPRINGS.page, { px: vx });
      return;
    }

    if (g.mode === 'dismiss') {
      const dx = sp.v.x;
      const dy = sp.v.y;
      const far = Math.hypot(dx, dy);
      const flung = Math.hypot(vx, vy) > 750;
      if (far > 110 || flung) {
        close({ x: vx, y: vy });
        return;
      }
      setHush(false);
      go({ x: 0, y: 0, s: 1, c: 0, o: 1, shade: 1 }, SPRINGS.settle, { x: vx, y: vy });
      return;
    }

    if (g.mode === 'pan') {
      /* A flick carries a little way, then the edges catch it. A pan that was
         a pinch a moment ago may still be past the zoom limits: it comes back
         inside them around the finger. */
      if (sp.v.s < 0.8) {
        close({ x: vx, y: vy });
        return;
      }
      const s = clamp(sp.v.s, 1, MAX_ZOOM);
      const z = s === sp.v.s ? { x: sp.v.x, y: sp.v.y } : zoomAt(s, e.clientX, e.clientY, { ...sp.v });
      if (s <= 1.02) {
        go({ s: 1, x: 0, y: 0 }, SPRINGS.zoom);
        return;
      }
      const b = bounds(s);
      go(
        { s, x: clamp(z.x + vx * 0.18, -b.mx, b.mx), y: clamp(z.y + vy * 0.18, -b.my, b.my) },
        SPRINGS.zoom,
        { x: vx, y: vy },
      );
      return;
    }

    if (g.mode === 'pinch') {
      /* let go past a limit: back inside it, keeping the point under the fingers */
      const s = clamp(sp.v.s, 1, MAX_ZOOM);
      if (s <= 1.02) {
        go({ s: 1, x: 0, y: 0, c: 0, o: 1, shade: 1 }, SPRINGS.zoom);
        return;
      }
      const z = zoomAt(s, g.mx, g.my, { ...sp.v });
      const b = bounds(s);
      go({ s, x: clamp(z.x, -b.mx, b.mx), y: clamp(z.y, -b.my, b.my) }, SPRINGS.zoom);
    }
  };

  const cancel = (e: PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size) return;
    gesture.current = null;
    setHush(false);
    const b = bounds(clamp(sp.v.s, 1, MAX_ZOOM));
    go(
      sp.v.s > 1.01
        ? { x: clamp(sp.v.x, -b.mx, b.mx), y: clamp(sp.v.y, -b.my, b.my), s: clamp(sp.v.s, 1, MAX_ZOOM) }
        : { px: 0, x: 0, y: 0, s: 1, c: 0, o: 1, shade: 1 },
      SPRINGS.settle,
    );
  };

  /* a trackpad pinch arrives as a wheel with ctrl held; a plain wheel pans a
     zoomed picture */
  wheelNow.current = (e: globalThis.WheelEvent) => {
    if (item.kind !== 'photo' || closing.current) return;
    if (!e.ctrlKey && sp.v.s <= 1.01) return;
    e.preventDefault();
    sp.stop();
    if (e.ctrlKey) {
      const s = clamp(sp.v.s * Math.exp(-e.deltaY * 0.012), 0.8, MAX_ZOOM * 1.15);
      const z = zoomAt(s, e.clientX, e.clientY, { ...sp.v });
      const b = bounds(s);
      sp.set({ s, x: band(z.x, b.mx), y: band(z.y, b.my) });
    } else {
      const b = bounds(sp.v.s);
      sp.set({ x: band(sp.v.x - e.deltaX, b.mx), y: band(sp.v.y - e.deltaY, b.my) });
    }
    window.clearTimeout(wheelTimer.current);
    wheelTimer.current = window.setTimeout(() => {
      const s = clamp(sp.v.s, 1, MAX_ZOOM);
      const b = bounds(s);
      go(s <= 1.02 ? { s: 1, x: 0, y: 0 } : { s, x: clamp(sp.v.x, -b.mx, b.mx), y: clamp(sp.v.y, -b.my, b.my) }, SPRINGS.zoom);
    }, 140);
  };

  /* ---------------- the pictures ---------------- */

  /* the current one and its neighbours, keyed by item so that the one that
     slides in is the same element that was waiting beside it — with two
     pictures, the other one waits on both sides */
  const panels: { d: number; it: MediaRef; key: string }[] = [{ d: 0, it: item, key: item.itemId }];
  if (many) {
    for (const d of [-1, 1]) {
      const it = nth(d);
      panels.push({ d, it, key: count === 2 ? `${it.itemId}#${d}` : it.itemId });
    }
  }

  const veil = (from: string) => `linear-gradient(${from}, rgba(0,0,0,.72), rgba(0,0,0,0))`;
  /* the chrome arrives a beat after the picture, so it is not in the way of the zoom */
  const chromeIn = `frankerFadeIn .2s ${CURVE} .06s backwards`;
  const hidden = bare || hush;

  return (
    <div
      ref={rootRef}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 70,
        display: 'grid',
        gridTemplateRows: '1fr',
        overflow: 'hidden',
      }}
    >
      {/* black, and only black: a photograph is the one thing in franker that
          should be looked at without the page around it. its own layer, so it
          can thin out under a drag while the picture stays solid */}
      <div ref={shadeRef} aria-hidden="true" style={{ position: 'absolute', inset: 0, background: '#000', opacity: 0 }} />

      {/* the pictures, filling everything, chrome floating over them */}
      <div
        ref={viewRef}
        onClick={stop}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={cancel}
        style={{
          position: 'relative',
          /* CSS paints a positioned box above a static one whatever the source
             order says, so this layer covered the two bars and swallowed every
             tap meant for a button. The bars answer with a stacking order of
             their own; this end of it has to be written down too. */
          zIndex: 0,
          gridArea: '1 / 1',
          overflow: 'hidden',
          touchAction: 'none',
          cursor: item.kind === 'video' ? 'default' : 'zoom-in',
        }}
      >
        <div ref={stripRef} style={{ position: 'absolute', inset: 0, willChange: 'transform' }}>
          {panels.map(({ d, it, key }) => (
            <div
              key={key}
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                width: '100%',
                left: `calc(${d * 100}% + ${d * GAP}px)`,
              }}
            >
              <div
                ref={
                  d === 0
                    ? (el) => {
                        stageRef.current = el;
                      }
                    : undefined
                }
                style={{ position: 'absolute', inset: 0, overflow: 'hidden', transformOrigin: '0 0' }}
              >
                <div
                  ref={
                    d === 0
                      ? (el) => {
                          innerRef.current = el;
                        }
                      : undefined
                  }
                  style={{ position: 'absolute', inset: 0, transformOrigin: '0 0' }}
                >
                {it.kind === 'photo' ? (
                  <PhotoFill fileId={it.fileId} label={it.caption} fit="contain" size={d === 0 ? 'full' : 'feed'} />
                ) : d === 0 ? (
                  <div style={{ position: 'absolute', inset: phone ? 0 : 40, display: 'grid', placeItems: 'center' }}>
                    <VideoStage fileId={it.fileId} label={it.caption} large />
                  </div>
                ) : (
                  <VideoPoster fileId={it.fileId} label={it.caption} />
                )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ---- top: the way out, and where you are ---- */}
      <div
        onClick={stop}
        style={{
          position: 'relative',
          zIndex: 1,
          gridArea: '1 / 1',
          alignSelf: 'start',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: phone ? '10px 12px 34px' : '14px 16px 40px',
          background: veil('to bottom'),
          opacity: hidden ? 0 : 1,
          pointerEvents: hidden ? 'none' : 'auto',
          transition: `opacity .25s ${EASE.settle}`,
          animation: chromeIn,
        }}
      >
        <Round onClick={() => close()} label="close">
          <Icon name="back" size={20} stroke={2.1} color={ON_BLACK} />
        </Round>
        {many && (
          <span
            style={{
              marginLeft: 'auto',
              fontSize: 13,
              fontWeight: 800,
              color: ON_BLACK,
              padding: '8px 12px',
              borderRadius: '11px 8px 10px 9px',
              background: 'rgba(255,255,255,.14)',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {at + 1} / {count}
          </span>
        )}
      </div>

      {/* ---- the two arrows, for a pointer that cannot swipe ---- */}
      {many && !phone && (
        <>
          <Side side="left" onClick={() => page(-1)} hidden={hidden} />
          <Side side="right" onClick={() => page(1)} hidden={hidden} />
        </>
      )}

      {/* ---- bottom: whose it is, what it says, what you can do ---- */}
      <div
        onClick={stop}
        style={{
          position: 'relative',
          zIndex: 1,
          gridArea: '1 / 1',
          alignSelf: 'end',
          display: 'flex',
          flexDirection: 'column',
          gap: 9,
          padding: phone ? '44px 14px 16px' : '52px 22px 20px',
          background: veil('to top'),
          cursor: 'default',
          opacity: hidden ? 0 : 1,
          pointerEvents: hidden ? 'none' : 'auto',
          transition: `opacity .25s ${EASE.settle}`,
          animation: chromeIn,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Avatar
            name={club?.name || ''}
            club
            fileId={club?.avatarId}
            size={34}
            radius="13px 10px 12px 11px"
            bg={C.page}
            title={club?.name}
            onClick={(e) => {
              e.stopPropagation();
              actions.closeLightbox();
              actions.openProfile(item.clubId, true);
            }}
            style={{ color: C.ink }}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <button
              type="button"
              onClick={() => {
                actions.closeLightbox();
                actions.openProfile(item.clubId, true);
              }}
              style={{
                display: 'block',
                border: 'none',
                background: 'none',
                padding: 0,
                fontFamily: 'inherit',
                fontSize: 15,
                fontWeight: 800,
                color: ON_BLACK,
                cursor: 'pointer',
                maxWidth: '100%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {club?.name}
              {post && (
                <span style={{ color: ON_BLACK_QUIET, fontWeight: 400 }}> · {since(post.createdAt)}</span>
              )}
            </button>
            <div
              style={{
                fontSize: 12.5,
                color: ON_BLACK_QUIET,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {post
                ? names(
                    post.personIds.slice(0, 2).map((id) => personById(data, id)?.name || ''),
                    Math.max(0, post.personIds.length - 2),
                  )
                : ''}
            </div>
          </div>
        </div>

        {!!item.caption && (
          <div style={{ fontSize: 13.5, color: ON_BLACK_QUIET, lineHeight: 1.45, textWrap: 'pretty' }}>
            {item.caption}
          </div>
        )}

        {!!post?.text && !item.caption && (
          <div
            style={{
              fontSize: 14,
              lineHeight: 1.45,
              color: ON_BLACK_QUIET,
              textWrap: 'pretty',
              /* two lines of the post, not the post: the picture is the point */
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {post.text}
          </div>
        )}

        {post && (
          <div style={{ display: 'flex', alignItems: 'center', gap: phone ? 4 : 10, flexWrap: 'wrap' }}>
            <DarkAction onClick={() => actions.toggleLike(post.id)} pops={!liked} color={liked ? ON_BLACK : ON_BLACK_QUIET}>
              <Icon name="like" size={19} fill={liked ? ON_BLACK : 'none'} />
              <Count n={post.likes.length} />
            </DarkAction>
            <DarkAction
              onClick={() => {
                actions.closeLightbox();
                actions.openPost(post.id);
              }}
              color={ON_BLACK_QUIET}
            >
              <Icon name="reply" size={19} />
              <Count n={post.comments.length} />
            </DarkAction>
            <DarkAction onClick={() => actions.toggleBoost(post.id)} pops={!boosted} color={boosted ? ON_BLACK : ON_BLACK_QUIET}>
              <Icon name="boost" size={19} />
              <Count n={post.boosts.length} />
            </DarkAction>
            <DarkAction
              onClick={() => {
                actions.closeLightbox();
                actions.openShare(post.id);
              }}
              color={ON_BLACK_QUIET}
            >
              <Icon name="share" size={19} />
            </DarkAction>
            <button
              type="button"
              onClick={() => {
                actions.closeLightbox();
                actions.openPost(post.id);
              }}
              style={{
                marginLeft: 'auto',
                flex: 'none',
                minHeight: 44,
                border: `1.5px solid rgba(233,233,233,.5)`,
                background: 'none',
                color: ON_BLACK,
                fontFamily: 'inherit',
                fontSize: 13,
                fontWeight: 800,
                padding: '9px 14px',
                borderRadius: '11px 8px 10px 9px',
                cursor: 'pointer',
              }}
            >
              open post
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** a 44px circle-ish button that reads on a photograph of anything */
function Round({
  children,
  onClick,
  label,
}: {
  children: React.ReactNode;
  onClick: () => void;
  label: string;
}) {
  return (
    <Hover
      as="button"
      type="button"
      aria-label={label}
      title={label}
      onClick={(e: MouseEvent) => {
        e.stopPropagation();
        onClick();
      }}
      style={{
        flex: 'none',
        display: 'grid',
        placeItems: 'center',
        width: 44,
        height: 44,
        border: 'none',
        background: 'rgba(255,255,255,.14)',
        borderRadius: '15px 11px 14px 12px',
        cursor: 'pointer',
        transition: `background .3s ${EASE.scribble}`,
      }}
      hoverStyle={{ background: 'rgba(255,255,255,.28)' }}
    >
      {children}
    </Hover>
  );
}

/** the desktop's way to step: a big target down the side, out of the picture's way */
function Side({
  side,
  onClick,
  hidden,
}: {
  side: 'left' | 'right';
  onClick: () => void;
  hidden: boolean;
}) {
  return (
    <div
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'relative',
        zIndex: 1,
        gridArea: '1 / 1',
        alignSelf: 'center',
        justifySelf: side === 'left' ? 'start' : 'end',
        padding: 16,
        opacity: hidden ? 0 : 1,
        pointerEvents: hidden ? 'none' : 'auto',
        transition: `opacity .25s ${EASE.settle}`,
      }}
    >
      <Round onClick={onClick} label={side === 'left' ? 'previous' : 'next'}>
        <Icon
          name="back"
          size={21}
          stroke={2.1}
          color={C.page}
          style={side === 'right' ? { transform: 'rotate(180deg)' } : undefined}
        />
      </Round>
    </div>
  );
}

function DarkAction({
  children,
  color,
  onClick,
  pops,
}: {
  children: React.ReactNode;
  color: string;
  onClick: () => void;
  /** turning this on gets the overshoot a like gets */
  pops?: boolean;
}) {
  return (
    <Hover
      as="button"
      type="button"
      onClick={(e: MouseEvent) => {
        e.stopPropagation();
        if (pops) pop((e.currentTarget as HTMLElement).querySelector('svg'));
        onClick();
      }}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        minWidth: 44,
        minHeight: 44,
        border: 'none',
        background: 'none',
        color,
        fontFamily: 'inherit',
        fontSize: 14,
        fontWeight: 700,
        padding: '6px 9px',
        borderRadius: '10px 8px 9px 11px',
        cursor: 'pointer',
        transition: `color .35s ${EASE.scribble}`,
      }}
      hoverStyle={{ color: C.page }}
    >
      {children}
    </Hover>
  );
}
