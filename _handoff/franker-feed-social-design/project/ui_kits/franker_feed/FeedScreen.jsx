window.FK = window.FK || {};

function FeedScreen({
  posts, clubs, joinedClubs, club, onClub, members, follows, onFollowClub, onFollowPerson,
  onPost, onAction, loading, onReload
}) {
  const { Tabs, Composer, PostCard, ScribbleSkeleton, Icon } = window.__FRANKER_NS__;
  const [tab, setTab] = React.useState('for you');
  const shown = tab === 'your clubs'
    ? posts.filter(p => p.mine || joinedClubs.includes(p.club))
    : posts;

  return (
    <div>
      <header style={{
        position: 'sticky', top: 0, zIndex: 5, background: 'var(--header-veil)',
        backdropFilter: 'var(--header-blur)', borderBottom: 'var(--outline-hairline)'
      }}>
        <div style={{ padding: '18px 22px 12px', display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ fontSize: 'var(--text-display)', fontWeight: 800 }}>feed</div>
          <button type="button" onClick={onReload}
            style={{
              marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8,
              border: '1.5px solid var(--border-quiet)', background: 'none', color: 'var(--text-muted)',
              fontFamily: 'var(--font-sans)', fontSize: 'var(--text-meta)', fontWeight: 700,
              padding: '7px 12px', borderRadius: 'var(--radius-pill)', cursor: 'pointer',
              transition: 'all var(--dur-hover) var(--ease-scribble)'
            }}>
            <Icon name="refresh" size={15} stroke={2} />preview loading
          </button>
        </div>
        <Tabs items={['for you', 'your clubs']} value={tab} onChange={setTab} />
      </header>

      <Composer clubs={joinedClubs} club={club} onClubChange={onClub} members={members} onPost={onPost} />

      {loading ? <ScribbleSkeleton rows={3} /> : (
        <div>
          {shown.map(p => (
            <PostCard key={p.id} {...p} follows={follows}
              followingClub={!!follows[p.club]}
              onFollowClub={() => onFollowClub(p.club)}
              onFollowPerson={onFollowPerson}
              onAction={k => onAction(p.id, k)} />
          ))}
          <div style={{ padding: '26px 22px 60px', textAlign: 'center', fontSize: 'var(--text-meta)', fontWeight: 700, color: 'var(--text-muted)' }}>
            that's everything your clubs posted this term
          </div>
        </div>
      )}
    </div>
  );
}

window.FK.FeedScreen = FeedScreen;
