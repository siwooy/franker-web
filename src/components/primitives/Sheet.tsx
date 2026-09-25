import { useEffect, useRef, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { useBackClose } from '@/lib/backstack';
import { CURVE, REDUCED_MOTION, usePresence } from '@/lib/motion';
import { useFranker } from '@/state/store';
import { C } from '@/styles/theme';

/**
 * A sheet over the page: the share sheet, the list behind a count.
 *
 * On a phone it is a bottom sheet — it rises from the bottom edge, sits there
 * under your thumb, and can be pulled back down by its handle, the way every
 * sheet on a phone works. On a desktop it is a card in the middle that settles
 * up into place. Either way it leaves the way it came instead of vanishing, so
 * the page underneath is uncovered rather than cut back to.
 *
 * The owner keeps rendering its contents while it leaves, so it should read
 * them through `useSticky` — by then the store has already let them go.
 */
export function Sheet({
  open,
  onClose,
  children,
  maxWidth = 420,
  zIndex = 65,
  label,
  panelStyle,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: number;
  zIndex?: number;
  label?: string;
  panelStyle?: CSSProperties;
}) {
  const { vw } = useFranker();
  const phone = vw < 720;
  const { mounted, leaving } = usePresence(open, 260);
  const panel = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null);
  /* the phone's back button puts it away */
  useBackClose(open, onClose, 'sheet');

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open, onClose]);

  if (!mounted) return null;

  /* pulled by the handle: follows the finger down, never up, and lets go
     either back into place or out, depending on how far and how fast */
  const grab = (e: PointerEvent) => {
    if (!phone || REDUCED_MOTION) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, t: performance.now(), dy: 0 };
    if (panel.current) panel.current.style.transition = 'none';
  };
  const pull = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || !panel.current) return;
    d.dy = Math.max(0, e.clientY - d.y);
    panel.current.style.transform = `translateY(${d.dy}px)`;
  };
  const release = () => {
    const d = drag.current;
    drag.current = null;
    const el = panel.current;
    if (!d || !el) return;
    const speed = d.dy / Math.max(1, performance.now() - d.t);
    if (d.dy > 110 || (d.dy > 24 && speed > 0.6)) {
      el.style.transition = `transform .24s ${CURVE}`;
      el.style.transform = 'translateY(100%)';
      onClose();
      return;
    }
    el.style.transition = `transform .35s ${CURVE}`;
    el.style.transform = '';
  };

  const scrim = leaving ? `frankerFadeOut .26s ${CURVE} both` : `frankerFadeIn .3s ${CURVE} both`;
  const move = phone
    ? leaving
      ? `frankerSheetDown .26s ${CURVE} both`
      : `frankerSheetUp .42s ${CURVE} both`
    : leaving
      ? `frankerCardOut .22s ${CURVE} both`
      : `frankerCardIn .35s ${CURVE} both`;

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex,
        display: 'grid',
        placeItems: phone ? 'end stretch' : 'center',
        padding: phone ? 0 : 28,
        cursor: 'pointer',
        /* nothing underneath reacts to a sheet that is on its way out */
        pointerEvents: leaving ? 'none' : undefined,
      }}
    >
      {/* the scrim fades on its own layer, so the sheet's movement does not
          drag a full-screen blur along with it */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(68,68,68,.72)',
          backdropFilter: 'blur(5px)',
          animation: scrim,
        }}
      />
      <div style={{ position: 'relative', width: '100%', maxWidth: phone ? 'none' : maxWidth, animation: move }}>
        <div
          ref={panel}
          role="dialog"
          aria-modal="true"
          aria-label={label}
          onClick={(e) => e.stopPropagation()}
          style={{
            width: '100%',
            maxHeight: phone ? '86svh' : '78vh',
            background: C.page,
            border: `1.5px solid ${C.ink}`,
            borderBottom: phone ? 'none' : `1.5px solid ${C.ink}`,
            borderRadius: phone ? '22px 18px 0px 0px' : '19px 14px 17px 15px',
            paddingBottom: phone ? 'env(safe-area-inset-bottom, 0px)' : undefined,
            cursor: 'default',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {phone && (
            <div
              onPointerDown={grab}
              onPointerMove={pull}
              onPointerUp={release}
              onPointerCancel={release}
              aria-hidden="true"
              style={{ flex: 'none', display: 'grid', placeItems: 'center', height: 28, touchAction: 'none', cursor: 'grab' }}
            >
              <span style={{ width: 38, height: 4, background: C.quiet, borderRadius: '3px 2px 3px 2px' }} />
            </div>
          )}
          <div style={{ minHeight: 0, display: 'flex', flexDirection: 'column', ...panelStyle }}>{children}</div>
        </div>
      </div>
    </div>
  );
}
