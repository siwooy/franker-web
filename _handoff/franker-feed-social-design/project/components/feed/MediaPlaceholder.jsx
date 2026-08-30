import React from 'react';
import { Icon } from '../icons/Icon.jsx';

const SCRIBBLE = 'M9 13 C60 5, 140 7, 191 7 C140 18, 60 16, 10 26 C65 33, 145 31, 192 22 C140 36, 58 38, 9 45 C60 52, 150 51, 191 41 C140 56, 55 58, 10 65 C60 72, 150 71, 192 61 C140 77, 55 79, 9 87 C60 94, 150 93, 191 82 C140 97, 60 99, 10 101';

export function MediaPlaceholder({ caption = 'photo', video = false, height = 240, style }) {
  return (
    <div style={{
      position: 'relative', border: 'var(--outline-card)', borderRadius: 'var(--radius-hand-lg)',
      height, display: 'grid', placeItems: 'center', overflow: 'hidden', ...style
    }}>
      <svg viewBox="0 0 200 108" preserveAspectRatio="none" style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' }}>
        <path d={SCRIBBLE} fill="none" stroke="var(--scribble-ink)" strokeWidth="15"
          strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" opacity=".55" />
      </svg>
      {video && (
        <div style={{
          position: 'relative', width: 64, height: 64, border: '2.5px solid var(--border-strong)',
          borderRadius: 'var(--radius-round)', background: 'var(--page)', display: 'grid', placeItems: 'center'
        }}>
          <Icon name="play" size={26} stroke={1.9} />
        </div>
      )}
      <span style={{
        position: 'absolute', left: 14, bottom: 14, fontFamily: 'var(--font-sans)',
        fontSize: 'var(--text-meta)', fontWeight: 700, color: 'var(--text-caption)',
        background: 'var(--page)', padding: '7px 13px', borderRadius: 'var(--radius-hand-sm)'
      }}>{caption}</span>
    </div>
  );
}
