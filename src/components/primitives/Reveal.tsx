import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { closeSlot, openSlot, play } from '@/lib/motion';

/**
 * Something that opens inside the flow of a page — a panel under a button, a
 * chip above a box — and pushes what is below it rather than shoving it.
 *
 * It grows from nothing and folds back, and it stays in the DOM for the fold:
 * what it showed is kept, because by the time it is closing whatever decided
 * its contents has usually moved on. The first render does not animate —
 * something already open when the page appears was never opened.
 */
export function Reveal({
  open,
  children,
  style,
}: {
  open: boolean;
  children: ReactNode;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(open);
  const kept = useRef(children);
  if (open) kept.current = children;
  /* opening mounts it in this same render, so the effect below finds it */
  if (open && !shown) setShown(true);
  const was = useRef(open);

  useLayoutEffect(() => {
    const el = ref.current;
    const before = was.current;
    was.current = open;
    if (open === before || !el) return;
    /* a fold interrupted by reopening, or the other way round */
    el.getAnimations().forEach((a) => a.cancel());
    el.style.overflow = '';
    if (open) {
      openSlot(el);
      play(el, [{ opacity: 0 }, { opacity: 1 }], 260, { delay: 60 });
      return;
    }
    let live = true;
    closeSlot(el, 240).then(() => {
      if (live) setShown(false);
    });
    return () => {
      live = false;
    };
  }, [open]);

  if (!shown) return null;
  return (
    <div ref={ref} style={style}>
      {open ? children : kept.current}
    </div>
  );
}
