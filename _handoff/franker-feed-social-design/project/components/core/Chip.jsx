import React from 'react';
import { Icon } from '../icons/Icon.jsx';

export function Chip({ children, icon, selected = false, dashed = false, onClick, onRemove, style }) {
  const interactive = !!onClick;
  return (
    <span onClick={onClick}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 7,
        border: dashed ? '1.5px dashed var(--border-quiet)' : '1.5px solid ' + (selected ? 'var(--border-strong)' : 'var(--border-quiet)'),
        background: selected ? 'var(--surface-raised)' : 'var(--surface-card)',
        color: selected ? 'var(--text-strong)' : 'var(--text-caption)',
        fontFamily: 'var(--font-sans)', fontSize: 'var(--text-meta)', fontWeight: 700,
        padding: '7px 11px', borderRadius: 'var(--radius-pill)',
        cursor: interactive ? 'pointer' : 'default',
        transition: 'all var(--dur-hover) var(--ease-scribble)', ...style
      }}>
      {icon && <Icon name={icon} size={16} />}
      {children}
      {onRemove && (
        <button type="button" onClick={e => { e.stopPropagation(); onRemove(); }}
          style={{ border: 'none', background: 'none', color: 'var(--text-muted)', font: 'inherit', cursor: 'pointer', padding: '0 2px' }}>
          remove
        </button>
      )}
    </span>
  );
}
