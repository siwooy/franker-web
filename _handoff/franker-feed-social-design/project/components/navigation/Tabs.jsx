import React from 'react';

export function Tabs({ items = [], value, onChange, style }) {
  return (
    <div style={{ display: 'flex', ...style }}>
      {items.map(item => {
        const active = item === value;
        return (
          <button key={item} type="button" onClick={() => onChange && onChange(item)}
            style={{
              flex: 1, background: 'none', border: 'none',
              borderBottom: '3px solid ' + (active ? 'var(--border-strong)' : 'var(--divider-soft)'),
              color: active ? 'var(--text-strong)' : 'var(--text-muted)',
              fontFamily: 'var(--font-sans)', fontSize: 'var(--text-body-md)', fontWeight: 800,
              padding: '12px 0 14px', cursor: 'pointer',
              transition: 'all var(--dur-hover) var(--ease-scribble)'
            }}>
            {item}
          </button>
        );
      })}
    </div>
  );
}
