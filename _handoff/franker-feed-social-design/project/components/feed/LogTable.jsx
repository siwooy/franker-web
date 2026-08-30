import React from 'react';
import { Icon } from '../icons/Icon.jsx';

export function LogTable({ title = 'activity log', date, rows = [], signers, style }) {
  return (
    <div style={{
      border: 'var(--outline-card)', borderRadius: 'var(--radius-hand-lg)',
      background: 'var(--surface-raised)', overflow: 'hidden',
      fontFamily: 'var(--font-sans)', ...style
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px', borderBottom: '1.5px solid var(--hairline)' }}>
        <Icon name="lines" size={18} />
        <span style={{ fontSize: 'var(--text-body-md)', fontWeight: 800 }}>{title}</span>
        {date && <span style={{ marginLeft: 'auto', fontSize: 'var(--text-meta)', color: 'var(--text-muted)' }}>{date}</span>}
      </div>
      {rows.map((r, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'baseline', gap: 12, padding: '11px 16px', borderBottom: '1px solid var(--divider-soft)' }}>
          <span style={{ fontSize: 'var(--text-body-sm)', color: 'var(--text-muted)', minWidth: '38%' }}>{r.k}</span>
          <span style={{ fontSize: 'var(--text-body-md)', fontWeight: 700 }}>{r.v}</span>
        </div>
      ))}
      {signers && <div style={{ padding: '12px 16px', fontSize: 'var(--text-meta)', color: 'var(--text-muted)' }}>{signers}</div>}
    </div>
  );
}
