import React from 'react';
import { AvatarStack } from '../core/AvatarStack.jsx';
import { Avatar } from '../core/Avatar.jsx';
import { FollowButton } from '../core/FollowButton.jsx';

function join(names, hidden) {
  const head = names.length > 1 ? names.slice(0, -1).join(', ') + ' & ' + names[names.length - 1] : names[0];
  if (!hidden) return head;
  return head + ' & ' + hidden + (hidden > 1 ? ' others' : ' other');
}

export function ContributorRow({ names = [], follows = {}, onFollow, style }) {
  const [open, setOpen] = React.useState(false);
  const hidden = Math.max(0, names.length - 2);
  return (
    <div style={style}>
      <button type="button" onClick={() => setOpen(o => !o)}
        style={{
          display: 'flex', alignItems: 'center', gap: 7, marginTop: 3, border: 'none',
          background: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', minWidth: 0
        }}>
        <AvatarStack names={names} max={2} moreActive={open} onMore={() => setOpen(o => !o)} />
        <span style={{
          fontFamily: 'var(--font-sans)', fontSize: 'var(--text-meta)', color: 'var(--text-caption)',
          minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
        }}>{join(names.slice(0, 2), hidden)}</span>
      </button>
      {open && (
        <div style={{
          marginTop: 9, border: 'var(--outline-card)', borderRadius: 'var(--radius-hand-md)',
          background: 'var(--surface-raised)', padding: 7, fontFamily: 'var(--font-sans)'
        }}>
          <div style={{ padding: '7px 10px 6px', fontSize: 'var(--text-micro)', fontWeight: 700, color: 'var(--text-muted)' }}>everyone who worked on this</div>
          {names.map(n => (
            <div key={n} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 10px' }}>
              <Avatar kind="inline" name={n} size={26} />
              <span style={{ flex: 1, minWidth: 0, fontSize: 'var(--text-body-sm)', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n}</span>
              <FollowButton size="md" following={!!follows[n]} onClick={() => onFollow && onFollow(n)} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
