import type { CSSProperties } from 'react';
import { CURVE } from '@/lib/motion';
import { C } from '@/styles/theme';

/**
 * A row of equal tabs over a grey rule, with one ink bar under the chosen one.
 *
 * The bar is its own element and slides from tab to tab, rather than each
 * tab's underline switching colour — so a change of tab reads as a movement
 * from here to there, not two things blinking at once. It travels by
 * transform, which the compositor does on its own.
 */
export function Tabs<K extends string>({
  tabs,
  value,
  onChange,
  style,
}: {
  tabs: readonly { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
  style?: CSSProperties;
}) {
  const at = Math.max(0, tabs.findIndex((t) => t.key === value));
  return (
    <div role="tablist" style={{ display: 'flex', position: 'relative', ...style }}>
      {tabs.map((t) => {
        const on = t.key === value;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(t.key)}
            style={{
              flex: 1,
              minHeight: 44,
              background: 'none',
              border: 'none',
              borderBottom: '3px solid rgba(173,173,173,.35)',
              color: on ? C.ink : C.quietText,
              fontFamily: 'inherit',
              fontSize: 15,
              fontWeight: 800,
              padding: '12px 0 14px',
              cursor: 'pointer',
              transition: `color .35s ${CURVE}`,
            }}
          >
            {t.label}
          </button>
        );
      })}
      <span
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: 0,
          bottom: 0,
          width: `${100 / Math.max(1, tabs.length)}%`,
          height: 3,
          background: C.ink,
          borderRadius: '2px 1px 0px 0px',
          transform: `translateX(${at * 100}%)`,
          transition: `transform .35s ${CURVE}`,
          pointerEvents: 'none',
        }}
      />
    </div>
  );
}
