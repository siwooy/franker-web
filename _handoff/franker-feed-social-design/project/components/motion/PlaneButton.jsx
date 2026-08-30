import React from 'react';

const WAVE = 'M4 12.4 C11 3.1, 21.5 1.5, 29 11.6 C36.5 21.4, 46.5 22.7, 54.5 12.2 C62 4.4, 71 2.1, 81 12.7 C89.5 20.2, 98.5 21.5, 107.5 11.7 C116 6, 125 3.8, 136 12.5 C145 18.3, 154.5 19.6, 165.5 11.8 C175 7.8, 185.5 5.8, 196.5 12.6 C206 16.3, 217 17.2, 228.5 11.7 C239.5 9.3, 250.5 7.8, 263 12.4 C275 14.7, 287.5 15.5, 299.5 11.8 C313 10.5, 327.5 9.5, 341.5 12.3 C355.5 13.2, 371 13.7, 396 11.9';
const PLANE = ['M3.1 7.9 C8.6 9.5, 14.7 10.9, 21 12 C14.9 13.5, 8.9 15.2, 3.3 16.9 C4.6 14.2, 5.4 13, 5.6 12.1 C5.2 11.1, 4.3 9.7, 3.1 7.9', 'M5.6 12.1 C10.7 12.1, 15.9 12, 21 12'];

const KEYFRAMES = `
@keyframes fk-pan {
  0%   { transform: translateX(0); animation-timing-function: cubic-bezier(.4,0,.65,1) }
  20%  { transform: translateX(-26px); animation-timing-function: linear }
  100% { transform: translateX(-324px) }
}
@keyframes fk-pen { from { stroke-dashoffset: 100 } to { stroke-dashoffset: 0 } }
@keyframes fk-fly {
  0%   { transform: translate(0, 0) rotate(0deg); opacity: 0; animation-timing-function: linear }
  7%   { transform: translate(2px, 1px) rotate(4deg); opacity: 1; animation-timing-function: cubic-bezier(.4,.1,.7,.9) }
  24%  { transform: translate(11px, 4px) rotate(7deg); animation-timing-function: cubic-bezier(.2,.8,.4,1) }
  44%  { transform: translate(26px, -3px) rotate(-7deg); animation-timing-function: cubic-bezier(.5,0,.6,1) }
  62%  { transform: translate(45px, -8px) rotate(-4deg); animation-timing-function: cubic-bezier(.3,.6,.4,1) }
  78%  { transform: translate(66px, -16px) rotate(-13deg); animation-timing-function: cubic-bezier(.4,0,.7,1) }
  100% { transform: translate(112px, -36px) rotate(-9deg); opacity: 1 }
}
`;

export function PlaneButton({ label = 'post', disabled = false, duration = 3700, onPost, style }) {
  const [flying, setFlying] = React.useState(false);
  const timer = React.useRef(null);
  React.useEffect(() => () => clearTimeout(timer.current), []);

  const go = () => {
    if (disabled || flying) return;
    setFlying(true);
    onPost && onPost();
    timer.current = setTimeout(() => setFlying(false), duration);
  };
  const lit = !disabled || flying;

  return (
    <button type="button" onClick={go} disabled={disabled || flying}
      style={{
        position: 'relative', overflow: 'hidden', display: 'grid', placeItems: 'center',
        border: '2px solid var(--border-strong)',
        background: lit ? 'var(--surface-inverse)' : 'none',
        color: lit ? 'var(--text-on-inverse)' : 'var(--text-muted)',
        opacity: lit ? 1 : 0.5, fontFamily: 'var(--font-sans)', fontSize: 'var(--text-body-md)',
        fontWeight: 800, padding: '10px 20px', borderRadius: 'var(--radius-hand-md)',
        minWidth: 96, height: 43, cursor: disabled ? 'default' : 'pointer',
        transition: 'all var(--dur-hover) var(--ease-scribble)', ...style
      }}>
      <style>{KEYFRAMES}</style>
      {!flying && <span>{label}</span>}
      {flying && (
        <>
          <span style={{
            position: 'relative', display: 'block', width: 72, height: 22, overflow: 'hidden',
            WebkitMaskImage: 'linear-gradient(90deg, rgba(0,0,0,0) 0, #000 9px, #000 calc(100% - 9px), rgba(0,0,0,0) 100%)',
            maskImage: 'linear-gradient(90deg, rgba(0,0,0,0) 0, #000 9px, #000 calc(100% - 9px), rgba(0,0,0,0) 100%)'
          }}>
            <svg viewBox="0 0 400 24" width="400" height="22"
              style={{ position: 'absolute', left: 0, top: 0, animation: 'fk-pan 1.45s linear both, franker-fade-out .3s var(--ease-settle) 2.15s forwards' }}>
              <path pathLength="100" d={WAVE} fill="none" stroke="var(--scribble-on-inverse)" strokeWidth="3.2"
                strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"
                style={{ strokeDasharray: 100, animation: 'fk-pen 1.45s linear both' }} />
            </svg>
          </span>
          <span style={{ position: 'absolute', left: 'calc(50% + 18px)', top: 8, display: 'block', animation: 'fk-fly .9s linear 1.42s both' }}>
            <svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="var(--scribble-on-inverse)" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              {PLANE.map((d, i) => <path key={i} d={d} />)}
            </svg>
          </span>
          <span style={{
            position: 'absolute', inset: 0, display: 'grid', placeItems: 'center',
            fontSize: 'var(--text-body-sm)', fontWeight: 800, color: 'var(--text-on-inverse)',
            animation: 'franker-fade-in .34s var(--ease-settle) 2.35s both'
          }}>posted</span>
        </>
      )}
    </button>
  );
}
