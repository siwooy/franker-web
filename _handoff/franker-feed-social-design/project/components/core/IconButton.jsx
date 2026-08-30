import React from 'react';
import { Icon } from '../icons/Icon.jsx';

export function IconButton({ name = 'dots', size = 18, label, active = false, onClick, style }) {
  return (
    <button type="button" aria-label={label || name} onClick={onClick}
      style={{
        display: 'grid', placeItems: 'center', width: 34, height: 34, border: 'none',
        background: active ? 'var(--surface-hover)' : 'none',
        color: active ? 'var(--text-strong)' : 'var(--text-muted)',
        borderRadius: 'var(--radius-hand-sm)', cursor: 'pointer',
        transition: 'all var(--dur-hover) var(--ease-scribble)', ...style
      }}
      onMouseEnter={e => { e.currentTarget.style.color = 'var(--text-strong)'; e.currentTarget.style.background = 'var(--surface-hover)'; }}
      onMouseLeave={e => { e.currentTarget.style.color = active ? 'var(--text-strong)' : 'var(--text-muted)'; e.currentTarget.style.background = active ? 'var(--surface-hover)' : 'none'; }}>
      <Icon name={name} size={size} />
    </button>
  );
}
