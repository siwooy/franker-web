import React from 'react';
import { Icon } from '../icons/Icon.jsx';

const RADII = {
  a: 'var(--radius-hand-a)', b: 'var(--radius-hand-b)',
  md: 'var(--radius-hand-md)', pill: 'var(--radius-pill)'
};

export function Button({
  children, variant = 'primary', size = 'md', icon, iconAfter, radius = 'md',
  disabled = false, onClick, style, title, type = 'button'
}) {
  const pad = size === 'sm' ? '7px 11px' : size === 'lg' ? '13px 18px' : '10px 20px';
  const font = size === 'sm' ? 'var(--text-meta)' : size === 'lg' ? '17px' : 'var(--text-body-md)';
  const base = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10,
    fontFamily: 'var(--font-sans)', fontSize: font, fontWeight: 800, padding: pad,
    borderRadius: RADII[radius] || RADII.md, cursor: disabled ? 'default' : 'pointer',
    transition: 'all var(--dur-hover) var(--ease-scribble)',
    opacity: disabled ? 0.5 : 1, minHeight: size === 'sm' ? 32 : 43,
    border: '2px solid var(--border-strong)'
  };
  const skin = {
    primary: { background: 'var(--surface-inverse)', color: 'var(--text-on-inverse)' },
    secondary: { background: 'none', color: 'var(--text-strong)' },
    quiet: { background: 'none', color: 'var(--text-muted)', border: '1.5px solid var(--border-quiet)', fontWeight: 700 },
    ghost: { background: 'none', color: 'var(--text-muted)', border: 'none', fontWeight: 700 }
  }[variant];

  return (
    <button type={type} title={title} disabled={disabled} onClick={onClick}
      style={{ ...base, ...skin, ...style }}
      onMouseEnter={e => {
        if (disabled) return;
        if (variant === 'primary') { e.currentTarget.style.background = 'var(--page)'; e.currentTarget.style.color = 'var(--text-strong)'; }
        else if (variant === 'secondary') { e.currentTarget.style.background = 'var(--surface-inverse)'; e.currentTarget.style.color = 'var(--text-on-inverse)'; }
        else { e.currentTarget.style.borderColor = 'var(--border-strong)'; e.currentTarget.style.color = 'var(--text-strong)'; e.currentTarget.style.background = variant === 'ghost' ? 'var(--surface-hover)' : 'none'; }
      }}
      onMouseLeave={e => {
        Object.assign(e.currentTarget.style, { background: skin.background, color: skin.color, borderColor: '' });
        e.currentTarget.style.border = skin.border || base.border;
      }}>
      {icon && <Icon name={icon} size={size === 'sm' ? 15 : 19} stroke={2} />}
      {children}
      {iconAfter && <Icon name={iconAfter} size={size === 'sm' ? 15 : 19} stroke={2} />}
    </button>
  );
}
