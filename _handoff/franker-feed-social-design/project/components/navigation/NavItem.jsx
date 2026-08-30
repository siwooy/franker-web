import React from 'react';
import { Icon } from '../icons/Icon.jsx';

export function NavItem({ label, icon = 'feed', active = false, compact = false, radius = 'a', onClick, href = '#' }) {
  const [hover, setHover] = React.useState(false);
  const inverted = hover;
  return (
    <a href={href} onClick={onClick} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: 13, justifyContent: compact ? 'center' : 'flex-start',
        fontFamily: 'var(--font-sans)', fontSize: 'var(--text-title)',
        fontWeight: active ? 800 : 400, textDecoration: 'none',
        padding: '10px 12px', borderRadius: 'var(--radius-hand-' + radius + ')',
        background: inverted ? 'var(--surface-inverse)' : active ? 'var(--surface-raised)' : 'none',
        color: inverted ? 'var(--text-on-inverse)' : 'var(--text-strong)',
        transition: 'all var(--dur-hover) var(--ease-scribble)'
      }}>
      <Icon name={icon} size={21} />
      {!compact && <span>{label}</span>}
    </a>
  );
}
