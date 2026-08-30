import React from 'react';
import { Avatar } from '../core/Avatar.jsx';
import { FollowButton } from '../core/FollowButton.jsx';
import { IconButton } from '../core/IconButton.jsx';
import { Icon } from '../icons/Icon.jsx';
import { ContributorRow } from './ContributorRow.jsx';
import { MediaPlaceholder } from './MediaPlaceholder.jsx';
import { LogTable } from './LogTable.jsx';
import { FileRow } from './FileRow.jsx';

const CRASH = `
@keyframes fk-crash {
  0%   { transform: translate(-28px, -28px) rotate(15deg) scale(.9); opacity: 0; animation-timing-function: cubic-bezier(.3,0,.7,1) }
  20%  { opacity: 1; animation-timing-function: cubic-bezier(.35,0,.72,1) }
  62%  { transform: translate(-11px, -12px) rotate(36deg) scale(1); animation-timing-function: cubic-bezier(.45,0,.8,1) }
  88%  { transform: translate(0px, 1px) rotate(56deg) scale(.97); opacity: 1 }
  100% { transform: translate(3px, 5px) rotate(66deg) scale(.88); opacity: 0 }
}
`;

const ACTIONS = [
  { key: 'replies', icon: 'reply' },
  { key: 'boosts', icon: 'boost' },
  { key: 'likes', icon: 'like' },
  { key: 'share', icon: 'share', label: 'share' }
];

export function PostCard({
  club, time, text, people = [], items = [], counts = {},
  liked = false, boosted = false, followingClub = false, follows = {},
  landing = false, onAction, onFollowClub, onFollowPerson, style
}) {
  const [hover, setHover] = React.useState(false);
  const mediaCount = items.filter(i => i.kind === 'photo' || i.kind === 'video').length;

  return (
    <article onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{
        display: 'grid', gridTemplateColumns: '46px 1fr', gap: 14, padding: 'var(--row-gutter)',
        borderBottom: 'var(--outline-hairline)', overflow: 'hidden',
        background: hover ? 'var(--surface-card)' : 'none',
        fontFamily: 'var(--font-sans)', color: 'var(--text-body)',
        transition: 'background var(--dur-hover) var(--ease-scribble)', ...style
      }}>
      <style>{CRASH}</style>
      <div style={{ position: 'relative', width: 46, height: 46 }}>
        <Avatar kind="club" name={club || ''}
          style={{ animation: landing ? 'franker-impact .55s var(--ease-impact) .8s both' : 'none' }} />
        {landing && (
          <span style={{ position: 'absolute', left: 9, top: 9, display: 'block', pointerEvents: 'none', animation: 'fk-crash .95s linear both' }}>
            <Icon name="plane" size={27} stroke={1.75} color="var(--explosive-gray)" />
          </span>
        )}
      </div>

      <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'var(--stack-gap)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 'var(--text-club)', fontWeight: 800 }}>{club}</span>
              <FollowButton following={followingClub} onClick={onFollowClub} />
              <span style={{ fontSize: 'var(--text-body-sm)', color: 'var(--text-muted)' }}>·</span>
              <span style={{ fontSize: 'var(--text-body-sm)', color: 'var(--text-muted)' }}>{time}</span>
            </div>
            <ContributorRow names={people} follows={follows} onFollow={onFollowPerson} />
          </div>
          <IconButton name="dots" label="post options" style={{ marginLeft: 'auto' }} />
        </div>

        <div style={{ fontSize: 'var(--text-post)', lineHeight: 'var(--leading-body)', textWrap: 'pretty', whiteSpace: 'pre-wrap' }}>{text}</div>

        {items.map((it, i) => (
          <React.Fragment key={i}>
            {(it.kind === 'photo' || it.kind === 'video') && (
              <MediaPlaceholder caption={it.caption} video={it.kind === 'video'} height={mediaCount > 1 ? 190 : 240} />
            )}
            {it.kind === 'log' && <LogTable title={it.title} date={it.date} rows={it.rows} signers={it.signers} />}
            {it.kind === 'file' && <FileRow name={it.name} meta={it.meta} />}
          </React.Fragment>
        ))}

        <div style={{ display: 'flex', gap: 4, marginTop: 2, flexWrap: 'wrap' }}>
          {ACTIONS.map(a => {
            const on = (a.key === 'likes' && liked) || (a.key === 'boosts' && boosted);
            return (
              <button key={a.key} type="button" onClick={() => onAction && onAction(a.key)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8, border: 'none',
                  background: on ? 'var(--state-selected)' : 'none',
                  color: on ? 'var(--text-strong)' : 'var(--text-muted)',
                  fontFamily: 'var(--font-sans)', fontSize: 'var(--text-meta)', fontWeight: 700,
                  padding: '7px 10px', borderRadius: 'var(--radius-pill)', cursor: 'pointer',
                  transition: 'all var(--dur-hover) var(--ease-scribble)'
                }}>
                <Icon name={a.icon} size={17} filled={a.key === 'likes' && liked} />
                {a.label || counts[a.key] || 0}
              </button>
            );
          })}
        </div>
      </div>
    </article>
  );
}
