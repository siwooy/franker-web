import React from 'react';

const RADIUS = {
  club: 'var(--radius-hand-md)',
  person: '14px 11px 15px 12px',
  inline: 'var(--radius-hand-sm)'
};

export function Avatar({ name = '', kind = 'person', size, tone, ring = false, style }) {
  const px = size || (kind === 'club' ? 46 : kind === 'inline' ? 22 : 44);
  const initials = kind === 'club'
    ? name.split(' ').map(w => w[0]).join('').slice(0, 2)
    : name.replace('ms. ', '').replace('mr. ', '').slice(0, 1);
  const bg = tone || (kind === 'club' ? 'var(--surface-inverse)' : 'var(--alpine-grey)');
  return (
    <span style={{
      width: px, height: px, flex: 'none', background: bg, color: 'var(--text-on-inverse)',
      borderRadius: RADIUS[kind], display: 'grid', placeItems: 'center',
      fontFamily: 'var(--font-sans)', fontWeight: 800,
      fontSize: px >= 44 ? Math.round(px * 0.37) : Math.round(px * 0.5),
      border: ring ? '2px solid var(--page)' : 'none', ...style
    }}>{initials}</span>
  );
}
