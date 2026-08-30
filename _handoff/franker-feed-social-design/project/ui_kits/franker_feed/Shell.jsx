window.FK = window.FK || {};

const NAV = [
  { label: 'feed', icon: 'feed', radius: 'a' },
  { label: 'clubs', icon: 'personPlus', radius: 'b' },
  { label: 'gallery', icon: 'photo', radius: 'c' },
  { label: 'logs', icon: 'lines', radius: 'd' },
  { label: 'files', icon: 'file', radius: 'a' },
  { label: 'you', icon: 'person', radius: 'b' }
];

function Shell({ screen, onScreen, me, clubs, sessions, follows, onFollow, children }) {
  const { NavItem, SearchInput, Card, Avatar, FollowButton, Button } = window.__FRANKER_NS__;
  const [w, setW] = React.useState(window.innerWidth);
  React.useEffect(() => {
    const on = () => setW(window.innerWidth);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  const compact = w < 1180;
  const rail = w >= 1060;

  return (
    <div style={{
      minHeight: '100vh', background: 'var(--page)', color: 'var(--text-body)',
      fontFamily: 'var(--font-sans)', letterSpacing: 'var(--tracking-tight)',
      display: 'flex', justifyContent: 'flex-start', width: 'fit-content', maxWidth: '100%', margin: '0 auto'
    }}>
      <nav style={{
        width: compact ? 'var(--col-nav-compact)' : 'var(--col-nav)', flex: 'none',
        padding: compact ? '24px 12px 26px' : '24px 24px 26px 28px',
        display: 'flex', flexDirection: 'column', gap: 30, position: 'sticky', top: 0,
        height: '100vh', borderRight: 'var(--outline-hairline)',
        alignItems: compact ? 'center' : 'stretch', overflow: 'hidden'
      }}>
        <a href="#" style={{ display: 'block', padding: '6px 4px' }}>
          <img src={compact ? '../../assets/franker-mark-f.png' : '../../assets/franker-logotype.png'}
            alt="franker" style={compact ? { height: 44, width: 44, display: 'block' } : { height: 42, display: 'block' }} />
        </a>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: -6 }}>
          {NAV.map(n => (
            <NavItem key={n.label} label={n.label} icon={n.icon} radius={n.radius} compact={compact}
              active={(n.label === 'feed' && screen === 'feed') || (n.label === 'clubs' && screen === 'club') || (n.label === 'logs' && screen === 'logs')}
              onClick={e => { e.preventDefault(); if (n.label === 'feed') onScreen('feed'); if (n.label === 'clubs') onScreen('club'); if (n.label === 'logs') onScreen('logs'); }} />
          ))}
        </div>
        <Button variant="primary" size="lg" icon="pen" radius="md"
          onClick={() => { onScreen('feed'); const t = document.querySelector('textarea'); t && t.focus(); }}>
          {compact ? '' : 'post'}
        </Button>
        <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px' }}>
          <Avatar kind="person" name={me.name} size={38} />
          {!compact && (
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 'var(--text-body-md)', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{me.name}</div>
              <div style={{ fontSize: 'var(--text-meta)', color: 'var(--text-muted)' }}>{me.handle} · 3 clubs</div>
            </div>
          )}
        </div>
      </nav>

      <main style={{
        width: 'var(--col-feed)', flex: '0 1 640px', maxWidth: 'var(--col-feed)',
        minWidth: w < 720 ? 300 : 430, borderRight: 'var(--outline-hairline)', minHeight: '100vh'
      }}>{children}</main>

      {rail && (
        <aside style={{
          flex: '0 1 340px', minWidth: 264, padding: '26px 26px 40px',
          display: 'flex', flexDirection: 'column', gap: 22, position: 'sticky', top: 0, alignSelf: 'flex-start'
        }}>
          <SearchInput />
          <Card title="coming up" icon="calendar">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {sessions.map(s => (
                <a key={s.what} href="#" style={{ display: 'block', textDecoration: 'none', color: 'inherit' }}>
                  <div style={{ fontSize: 'var(--text-micro)', fontWeight: 700, color: 'var(--text-muted)' }}>{s.when}</div>
                  <div style={{ fontSize: 'var(--text-body-md)', fontWeight: 800 }}>{s.what}</div>
                  <div style={{ fontSize: 'var(--text-meta)', color: 'var(--text-muted)' }}>{s.note}</div>
                </a>
              ))}
            </div>
          </Card>
          <Card title="explore clubs" icon="personPlus" radius="md">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {clubs.map(c => (
                <div key={c.name} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <Avatar kind="club" name={c.name} size={36} tone="var(--alpine-grey)" style={{ fontSize: 13 }} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 'var(--text-body-sm)', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.name}</div>
                    <div style={{ fontSize: 'var(--text-micro)', color: 'var(--text-muted)' }}>{c.meta}</div>
                  </div>
                  <FollowButton size="md" following={!!follows[c.name]} onClick={() => onFollow(c.name)} />
                </div>
              ))}
            </div>
          </Card>
          <div style={{ fontSize: 'var(--text-micro)', fontWeight: 600, color: 'var(--text-muted)', lineHeight: 'var(--leading-loose)' }}>
            franker for schools<br />lab safety · club rules · ask a teacher
          </div>
        </aside>
      )}
    </div>
  );
}

window.FK.Shell = Shell;
