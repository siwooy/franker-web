import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CURVE, usePresence } from '@/lib/motion';
import { C } from '@/styles/theme';

/**
 * A menu that cannot be clipped.
 *
 * Every dropdown in franker used to be `position: absolute` inside whatever
 * happened to be around it, and several of those things clip: a PostCard is
 * `overflow: hidden`, so was the middle column, so is the scroll container.
 * The post menu was cut off at the bottom edge of its own card.
 *
 * This renders into `document.body` instead, so no ancestor's overflow can
 * reach it, and positions itself from the trigger's box in viewport
 * coordinates. Two rules come free with that:
 *
 *   - it is clamped into the viewport with a 10px margin, so a menu opened
 *     near the right edge of a phone slides left instead of hanging off it;
 *   - it flips above the trigger when there is more room up than down, which
 *     is what a menu near the bottom of a phone needs.
 *
 * It closes on an outside click, on Escape, and on a scroll or resize —
 * because a fixed menu does not travel with the page, and a menu left behind
 * pointing at nothing is worse than a menu that shut.
 */
export function Dropdown({
  open,
  onClose,
  anchorRef,
  align = 'right',
  width,
  children,
  style,
}: {
  open: boolean;
  onClose: () => void;
  anchorRef: React.RefObject<HTMLElement | null>;
  /** which edge of the menu lines up with the same edge of the trigger */
  align?: 'left' | 'right';
  /** a minimum; the menu still shrinks to fit a narrow screen */
  width?: number;
  children: ReactNode;
  style?: CSSProperties;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ left: number; top: number; maxW: number; origin: string } | null>(null);
  /* it stays for its exit, shrinking back toward the button it came out of */
  const { mounted, leaving } = usePresence(open, 160);

  /* measured after paint, so the panel's real height decides whether it goes
     above or below rather than a guess */
  useLayoutEffect(() => {
    /* closed, it keeps where it was: it is still on screen, leaving */
    if (!open) return;
    const place = () => {
      const a = anchorRef.current;
      const p = panelRef.current;
      if (!a) return;
      const r = a.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const M = 10;
      const w = Math.min(p?.offsetWidth || width || 206, vw - M * 2);
      const h = p?.offsetHeight || 0;

      let left = align === 'right' ? r.right - w : r.left;
      left = Math.max(M, Math.min(left, vw - w - M));

      const below = vh - r.bottom;
      const flip = h > 0 && below < h + M && r.top > below;
      const top = flip ? Math.max(M, r.top - h - 6) : r.bottom + 6;

      /* it grows out of the corner nearest the button */
      const origin = `${flip ? 'bottom' : 'top'} ${align === 'right' ? 'right' : 'left'}`;
      setBox({ left, top, maxW: vw - M * 2, origin });
    };
    place();
    /* once more after the panel exists, now that its size is known */
    const id = requestAnimationFrame(place);
    return () => cancelAnimationFrame(id);
  }, [open, anchorRef, align, width]);

  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      const t = e.target as Node | null;
      if (!t) return;
      if (panelRef.current?.contains(t)) return;
      if (anchorRef.current?.contains(t)) return;
      onClose();
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    /* capture, so a menu item's own click is not treated as an outside one by
       a listener that ran first */
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('keydown', key);
    window.addEventListener('scroll', onClose, true);
    window.addEventListener('resize', onClose);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      document.removeEventListener('keydown', key);
      window.removeEventListener('scroll', onClose, true);
      window.removeEventListener('resize', onClose);
    };
  }, [open, onClose, anchorRef]);

  if (!mounted) return null;

  return createPortal(
    <div
      ref={panelRef}
      role="menu"
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        zIndex: 80,
        left: box?.left ?? -9999,
        top: box?.top ?? -9999,
        minWidth: width || 206,
        maxWidth: box?.maxW,
        border: `1.5px solid ${C.quiet}`,
        background: C.page,
        borderRadius: '15px 11px 14px 12px',
        padding: 7,
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        /* it is measured before it is placed; do not show it mid-measurement */
        visibility: box ? 'visible' : 'hidden',
        transformOrigin: box?.origin,
        pointerEvents: leaving ? 'none' : undefined,
        animation: leaving ? `frankerMenuOut .16s ${CURVE} both` : `frankerMenuIn .24s ${CURVE} both`,
        ...style,
      }}
    >
      {children}
    </div>,
    document.body,
  );
}
