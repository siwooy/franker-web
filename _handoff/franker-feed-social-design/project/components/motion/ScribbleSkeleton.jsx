import React from 'react';

const BAR = 'M6 5 C58 2, 138 2, 194 3 C140 8, 58 8, 8 11 C62 13, 150 12, 193 10';
const BLOB = 'M6 10 C16 5, 30 5, 38 8 C30 14, 14 14, 7 19 C17 22, 32 21, 38 25 C29 30, 13 30, 6 34 C15 38, 30 38, 37 36';
const FILL = 'M9 13 C60 5, 140 7, 191 7 C140 18, 60 16, 10 26 C65 33, 145 31, 192 22 C140 36, 58 38, 9 45 C60 52, 150 51, 191 41 C140 56, 55 58, 10 65 C60 72, 150 71, 192 61 C140 77, 55 79, 9 87 C60 94, 150 93, 191 82 C140 97, 60 99, 10 101';

function Stroke({ d, viewBox, width, height, weight, delay, style }) {
  return (
    <svg viewBox={viewBox} preserveAspectRatio="none" style={{ width, height, overflow: 'visible', ...style }}>
      <path pathLength="100" d={d} fill="none" stroke="var(--scribble-ink)" strokeWidth={weight}
        strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"
        style={{ strokeDasharray: '100 100', animation: 'franker-scribble-draw var(--dur-skeleton) linear ' + delay + 's infinite both' }} />
    </svg>
  );
}

export function ScribbleSkeleton({ rows = 3, media = true, style }) {
  const shapes = [
    { widths: ['42%', '100%', '78%'], media },
    { widths: ['34%', '100%', '84%'], media: false },
    { widths: ['38%', '100%'], media: false }
  ].slice(0, rows);

  return (
    <div style={style}>
      {shapes.map((row, r) => (
        <div key={r} style={{
          display: 'grid', gridTemplateColumns: '44px 1fr', gap: 14,
          padding: 'var(--row-gutter)', borderBottom: 'var(--outline-hairline)'
        }}>
          <Stroke d={BLOB} viewBox="0 0 44 44" width={44} height={44} weight={11} delay={r * 0.12} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {row.widths.map((w, i) => (
              <Stroke key={i} d={BAR} viewBox="0 0 200 14" width={w} height={14} weight={i === 0 ? 9 : 8}
                delay={r * 0.12 + (i + 1) * 0.07} />
            ))}
            {row.media && (
              <div style={{ height: 240, border: '1.5px solid var(--hairline)', borderRadius: 'var(--radius-hand-lg)', overflow: 'hidden' }}>
                <Stroke d={FILL} viewBox="0 0 200 108" width="100%" height="100%" weight={17} delay={0.28} style={{ overflow: 'hidden' }} />
              </div>
            )}
          </div>
        </div>
      ))}
      <div style={{ padding: '20px 22px', textAlign: 'center', fontFamily: 'var(--font-sans)', fontSize: 'var(--text-meta)', fontWeight: 700, color: 'var(--text-muted)' }}>
        scribbling the feed in…
      </div>
    </div>
  );
}
