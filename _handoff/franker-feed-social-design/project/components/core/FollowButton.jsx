import React from 'react';

export function FollowButton({ following = false, size = 'sm', onClick, style }) {
  const pad = size === 'md' ? '7px 13px' : '4px 10px';
  return (
    <button type="button" onClick={onClick}
      style={{
        border: '1.5px solid var(--border-strong)',
        background: following ? 'none' : 'var(--surface-inverse)',
        color: following ? 'var(--text-strong)' : 'var(--text-on-inverse)',
        fontFamily: 'var(--font-sans)', fontSize: size === 'md' ? 'var(--text-meta)' : 'var(--text-micro)',
        fontWeight: 800, padding: pad, borderRadius: 'var(--radius-hand-sm)', cursor: 'pointer',
        transition: 'all var(--dur-hover) var(--ease-scribble)', ...style
      }}>
      {following ? 'following' : 'follow'}
    </button>
  );
}
