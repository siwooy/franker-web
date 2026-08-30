import React from 'react';
import { Icon } from '../icons/Icon.jsx';

export function FileRow({ name = 'attachment.pdf', meta, action = 'get', onAction, style }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 13, border: 'var(--outline-card)',
      borderRadius: 'var(--radius-hand-md)', padding: '14px 16px', background: 'var(--surface-raised)',
      fontFamily: 'var(--font-sans)', transition: 'border-color var(--dur-hover) var(--ease-scribble)', ...style
    }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--border-strong)'; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border-quiet)'; }}>
      <Icon name="file" size={24} />
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 'var(--text-body-md)', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</div>
        {meta && <div style={{ fontSize: 'var(--text-meta)', color: 'var(--text-muted)' }}>{meta}</div>}
      </div>
      <button type="button" onClick={onAction}
        style={{
          marginLeft: 'auto', flex: 'none', display: 'flex', alignItems: 'center', gap: 8,
          border: '1.5px solid var(--border-strong)', background: 'none', color: 'var(--text-strong)',
          fontFamily: 'var(--font-sans)', fontSize: 'var(--text-meta)', fontWeight: 800,
          padding: '8px 13px', borderRadius: 'var(--radius-pill)', cursor: 'pointer',
          transition: 'all var(--dur-hover) var(--ease-scribble)'
        }}
        onMouseEnter={e => { e.currentTarget.style.background = 'var(--surface-inverse)'; e.currentTarget.style.color = 'var(--text-on-inverse)'; }}
        onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--text-strong)'; }}>
        <Icon name="download" size={15} />{action}
      </button>
    </div>
  );
}
