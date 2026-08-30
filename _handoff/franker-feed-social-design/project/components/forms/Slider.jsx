import React from 'react';

/* Franker's slider. Native <input type="range"> is replaced entirely: the track is a
   hand-drawn stroke, the thumb is a squarish blob with uneven radii, and the filled
   portion is a second, heavier stroke that draws over it. */

/* deliberately near-straight: path length must track x so the fill lands under the thumb */
const TRACK = 'M0 7 C50 5.6, 100 8.3, 150 6.9 C200 5.6, 250 8.2, 300 7 C333 6.2, 366 7.9, 400 7';

export function Slider({
  value = 50, min = 0, max = 100, step = 1, label, valueLabel,
  onChange, disabled = false, style
}) {
  const ref = React.useRef(null);
  const [drag, setDrag] = React.useState(false);
  const pct = Math.max(0, Math.min(1, (value - min) / (max - min)));

  const set = clientX => {
    const el = ref.current;
    if (!el || disabled) return;
    const r = el.getBoundingClientRect();
    const raw = min + ((clientX - r.left) / r.width) * (max - min);
    const snapped = Math.round(raw / step) * step;
    onChange && onChange(Math.max(min, Math.min(max, snapped)));
  };

  React.useEffect(() => {
    if (!drag) return;
    const move = e => set(e.touches ? e.touches[0].clientX : e.clientX);
    const up = () => setDrag(false);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
    window.addEventListener('touchmove', move);
    window.addEventListener('touchend', up);
    return () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
      window.removeEventListener('touchmove', move);
      window.removeEventListener('touchend', up);
    };
  }, [drag]);

  const key = e => {
    if (disabled) return;
    const d = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
    if (!d) return;
    e.preventDefault();
    onChange && onChange(Math.max(min, Math.min(max, value + d)));
  };

  return (
    <div style={{ fontFamily: 'var(--font-sans)', opacity: disabled ? 0.5 : 1, ...style }}>
      {(label || valueLabel) && (
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 9 }}>
          {label && <span style={{ fontSize: 'var(--text-body-sm)', fontWeight: 800 }}>{label}</span>}
          {valueLabel && <span style={{ marginLeft: 'auto', fontSize: 'var(--text-meta)', fontWeight: 700, color: 'var(--text-muted)' }}>{valueLabel}</span>}
        </div>
      )}
      <div ref={ref} role="slider" tabIndex={disabled ? -1 : 0}
        aria-valuenow={value} aria-valuemin={min} aria-valuemax={max} aria-label={label}
        onKeyDown={key}
        onMouseDown={e => { setDrag(true); set(e.clientX); }}
        onTouchStart={e => { setDrag(true); set(e.touches[0].clientX); }}
        style={{ position: 'relative', height: 26, cursor: disabled ? 'default' : 'pointer', outline: 'none' }}>
        <svg viewBox="0 0 400 14" preserveAspectRatio="none"
          style={{ position: 'absolute', left: 0, top: 6, width: '100%', height: 14, overflow: 'visible' }}>
          <path d={TRACK} fill="none" stroke="var(--alpine-grey)" strokeWidth="3"
            strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          <path pathLength="100" d={TRACK} fill="none" stroke="var(--explosive-gray)" strokeWidth="4.4"
            strokeLinecap="round" vectorEffect="non-scaling-stroke"
            style={{ strokeDasharray: (pct * 100).toFixed(2) + ' 1000', transition: drag ? 'none' : 'stroke-dasharray .35s var(--ease-scribble)' }} />
        </svg>
        <span style={{
          position: 'absolute', top: 3, left: 'calc(' + pct * 100 + '% - 10px)',
          width: 20, height: 20, background: 'var(--explosive-gray)',
          border: '2px solid var(--page)', borderRadius: '8px 6px 9px 7px',
          transform: drag ? 'scale(1.18) rotate(-6deg)' : 'none',
          transition: drag ? 'transform .18s var(--ease-impact)' : 'left .35s var(--ease-scribble), transform .25s var(--ease-scribble)'
        }} />
      </div>
    </div>
  );
}
