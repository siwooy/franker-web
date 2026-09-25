import { useLayoutEffect, useRef } from 'react';
import { n as fmt } from '@/lib/format';
import { play } from '@/lib/motion';

/**
 * A number that rolls when it changes: up from below when it grows, down from
 * above when it shrinks. The count under a heart is the first thing that
 * answers a tap, so it should visibly answer.
 */
export function Count({ n, blank = false }: { n: number; blank?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const was = useRef(n);
  useLayoutEffect(() => {
    if (was.current === n) return;
    const up = n > was.current;
    was.current = n;
    play(ref.current, [{ opacity: 0, translate: `0 ${up ? '55%' : '-55%'}` }, { opacity: 1, translate: '0 0' }], 280);
  }, [n]);
  return (
    <span ref={ref} style={{ display: 'inline-block', fontVariantNumeric: 'tabular-nums' }}>
      {blank && !n ? '' : fmt(n)}
    </span>
  );
}
