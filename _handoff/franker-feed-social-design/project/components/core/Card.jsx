import React from 'react';
import { Icon } from '../icons/Icon.jsx';

export function Card({ title, icon, children, radius = 'lg', padded = true, style }) {
  return (
    <section style={{
      border: 'var(--outline-card)',
      borderRadius: radius === 'lg' ? 'var(--radius-hand-lg)' : 'var(--radius-hand-md)',
      background: 'var(--surface-card)', padding: padded ? 18 : 0,
      fontFamily: 'var(--font-sans)', color: 'var(--text-body)', ...style
    }}>
      {title && (
        <header style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 14 }}>
          {icon && <Icon name={icon} size={18} />}
          <h3 style={{ margin: 0, fontSize: 'var(--text-club)', fontWeight: 800 }}>{title}</h3>
        </header>
      )}
      {children}
    </section>
  );
}
