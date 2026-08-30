window.FK = window.FK || {};

function ClubScreen({ club, meta, posts, follows, onFollowClub, onFollowPerson, onAction }) {
  const { PostCard, Avatar, FollowButton, Button, Tabs } = window.__FRANKER_NS__;
  const [tab, setTab] = React.useState('posts');
  const mine = posts.filter(p => p.club === club);
  const logs = mine.filter(p => (p.items || []).some(i => i.kind === 'log' || i.kind === 'file'));
  const list = tab === 'logs & files' ? logs : mine;

  return (
    <div>
      <header style={{ borderBottom: 'var(--outline-hairline)' }}>
        <div style={{ height: 132, borderBottom: 'var(--outline-hairline)', position: 'relative', overflow: 'hidden' }}>
          <svg viewBox="0 0 200 60" preserveAspectRatio="none" style={{ width: '100%', height: '100%' }}>
            <path d="M8 12 C60 4, 140 8, 192 6 C140 18, 60 14, 8 24 C64 32, 146 28, 192 20 C140 34, 56 38, 8 44 C60 52, 150 48, 192 40"
              fill="none" stroke="var(--scribble-ink)" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round"
              vectorEffect="non-scaling-stroke" opacity=".45" />
          </svg>
          <span style={{
            position: 'absolute', left: 22, bottom: 14, fontSize: 'var(--text-meta)', fontWeight: 700,
            color: 'var(--text-caption)', background: 'var(--page)', padding: '7px 13px', borderRadius: 'var(--radius-hand-sm)'
          }}>club banner · 1600×420</span>
        </div>
        <div style={{ padding: '18px 22px 14px', display: 'flex', alignItems: 'flex-start', gap: 14 }}>
          <Avatar kind="club" name={club} size={62} style={{ fontSize: 22, marginTop: -34, border: '3px solid var(--page)' }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 'var(--text-display)', fontWeight: 800 }}>{club}</div>
            <div style={{ fontSize: 'var(--text-body-sm)', color: 'var(--text-muted)', marginTop: 2 }}>{meta}</div>
            <div style={{ fontSize: 'var(--text-post)', lineHeight: 'var(--leading-body)', marginTop: 10, maxWidth: 460 }}>
              we build, fly and write up model rockets. everything we log here is checked by an advisor before it counts.
            </div>
          </div>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, flex: 'none' }}>
            <FollowButton size="md" following={!!follows[club]} onClick={() => onFollowClub(club)} />
            <Button variant="quiet" size="sm" icon="calendar">sessions</Button>
          </div>
        </div>
        <Tabs items={['posts', 'logs & files']} value={tab} onChange={setTab} />
      </header>
      {list.map(p => (
        <PostCard key={p.id} {...p} follows={follows} followingClub={!!follows[p.club]}
          onFollowClub={() => onFollowClub(p.club)} onFollowPerson={onFollowPerson}
          onAction={k => onAction(p.id, k)} />
      ))}
    </div>
  );
}

window.FK.ClubScreen = ClubScreen;
