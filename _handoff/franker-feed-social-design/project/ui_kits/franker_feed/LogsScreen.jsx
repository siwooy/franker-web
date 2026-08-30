window.FK = window.FK || {};

function LogsScreen({ posts }) {
  const { LogTable, FileRow, Card, Avatar } = window.__FRANKER_NS__;
  const logs = [];
  const files = [];
  posts.forEach(p => (p.items || []).forEach(it => {
    if (it.kind === 'log') logs.push({ ...it, club: p.club, people: p.people, time: p.time });
    if (it.kind === 'file') files.push({ ...it, club: p.club, time: p.time });
  }));

  return (
    <div>
      <header style={{
        position: 'sticky', top: 0, zIndex: 5, background: 'var(--header-veil)',
        backdropFilter: 'var(--header-blur)', borderBottom: 'var(--outline-hairline)',
        padding: '18px 22px 16px'
      }}>
        <div style={{ fontSize: 'var(--text-display)', fontWeight: 800 }}>logs &amp; files</div>
        <div style={{ fontSize: 'var(--text-body-sm)', color: 'var(--text-muted)', marginTop: 2 }}>
          everything your clubs recorded, newest first
        </div>
      </header>

      <div style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 22 }}>
        {logs.map((l, i) => (
          <div key={i}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 9 }}>
              <Avatar kind="club" name={l.club} size={28} style={{ fontSize: 12 }} />
              <span style={{ fontSize: 'var(--text-body-sm)', fontWeight: 800 }}>{l.club}</span>
              <span style={{ fontSize: 'var(--text-meta)', color: 'var(--text-muted)' }}>· {l.time} · {l.people.join(' & ')}</span>
            </div>
            <LogTable title={l.title} date={l.date} rows={l.rows} signers={l.signers} />
          </div>
        ))}

        <Card title="attachments" icon="file" radius="md">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {files.map((f, i) => <FileRow key={i} name={f.name} meta={f.meta + ' · ' + f.club} />)}
          </div>
        </Card>
      </div>
    </div>
  );
}

window.FK.LogsScreen = LogsScreen;
