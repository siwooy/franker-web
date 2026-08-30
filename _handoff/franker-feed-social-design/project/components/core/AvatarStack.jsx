import React from 'react';
import { Avatar } from './Avatar.jsx';
import { Icon } from '../icons/Icon.jsx';

export function AvatarStack({ names = [], max = 2, onMore, moreActive = false, style }) {
  const shown = names.slice(0, max);
  const hidden = Math.max(0, names.length - max);
  return (
    <span style={{ display: 'flex', paddingLeft: 7, flex: 'none', ...style }}>
      {shown.map(n => (
        <Avatar key={n} kind="inline" name={n} ring style={{ marginLeft: -7 }} />
      ))}
      {hidden > 0 && (
        <span onClick={onMore} title={names.slice(max).join(', ')}
          style={{
            width: 22, height: 22, marginLeft: -7, flex: 'none',
            background: moreActive ? 'var(--surface-inverse)' : 'var(--alpine-grey)',
            color: 'var(--text-on-inverse)', border: '2px solid var(--page)',
            borderRadius: 'var(--radius-hand-sm)', display: 'grid', placeItems: 'center',
            cursor: onMore ? 'pointer' : 'default'
          }}>
          <Icon name="dots" size={13} />
        </span>
      )}
    </span>
  );
}
