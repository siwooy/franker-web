import React from 'react';
import { Avatar } from '../core/Avatar.jsx';
import { Chip } from '../core/Chip.jsx';
import { Dropdown } from '../navigation/Dropdown.jsx';
import { PlaneButton } from '../motion/PlaneButton.jsx';
import { AvatarStack } from '../core/AvatarStack.jsx';
import { Icon } from '../icons/Icon.jsx';

const TYPES = [
  { kind: 'photo', label: 'photo', icon: 'photo' },
  { kind: 'video', label: 'video', icon: 'video' },
  { kind: 'log', label: 'activity log', icon: 'lines' },
  { kind: 'file', label: 'attachment', icon: 'file' }
];
const MORE = [
  { kind: 'sketch', label: 'sketch', icon: 'pen' },
  { kind: 'link', label: 'link', icon: 'link' },
  { kind: 'poll', label: 'poll', icon: 'lines' }
];

export function Composer({
  author = 'mira okonjo', clubs = [], club, onClubChange,
  members = [], limit = 280, onPost, style
}) {
  const [draft, setDraft] = React.useState('');
  const [staged, setStaged] = React.useState([]);
  const [contributors, setContributors] = React.useState([]);
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [contribOpen, setContribOpen] = React.useState(false);
  const ref = React.useRef(null);
  const left = limit - draft.length;
  const can = draft.trim().length > 0 && left >= 0;

  const add = t => { setStaged(s => [...s, { ...t, id: Math.random() }]); setMoreOpen(false); ref.current && ref.current.focus(); };

  return (
    <section style={{
      display: 'grid', gridTemplateColumns: '44px 1fr', gap: 14, padding: 'var(--row-gutter)',
      borderBottom: 'var(--outline-hairline)', fontFamily: 'var(--font-sans)', ...style
    }}>
      <Avatar kind="person" name={author} tone="var(--surface-inverse)" />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Dropdown label="posting to" groupLabel="your clubs" avatars value={club} options={clubs} onChange={onClubChange} />
          <div style={{ position: 'relative' }}>
            <button type="button" onClick={() => setContribOpen(o => !o)}
              style={{
                display: 'flex', alignItems: 'center', gap: 8,
                border: '1.5px solid ' + (contribOpen || contributors.length ? 'var(--border-strong)' : 'var(--border-quiet)'),
                background: 'none', color: contribOpen || contributors.length ? 'var(--text-strong)' : 'var(--text-muted)',
                fontSize: 'var(--text-meta)', fontWeight: 700, padding: '8px 12px',
                borderRadius: 'var(--radius-hand-b)', cursor: 'pointer',
                transition: 'all var(--dur-hover) var(--ease-scribble)'
              }}>
              <Icon name="personPlus" size={16} />
              {contributors.length ? contributors.length + ' contributors' : 'add contributors'}
            </button>
            {contribOpen && (
              <div style={{
                position: 'absolute', zIndex: 20, top: 'calc(100% + 7px)', left: 0, minWidth: 236,
                maxHeight: 268, overflow: 'auto', border: 'var(--outline-menu)', background: 'var(--page)',
                borderRadius: 'var(--radius-hand-md)', padding: 7
              }}>
                <div style={{ padding: '7px 10px 5px', fontSize: 'var(--text-micro)', fontWeight: 700, color: 'var(--text-muted)' }}>who worked on this</div>
                {members.map(m => {
                  const picked = contributors.includes(m);
                  return (
                    <button key={m} type="button"
                      onClick={() => setContributors(c => picked ? c.filter(x => x !== m) : [...c, m])}
                      style={{
                        display: 'flex', width: '100%', alignItems: 'center', gap: 10, textAlign: 'left',
                        border: 'none', background: picked ? 'var(--surface-hover)' : 'none',
                        color: 'var(--text-strong)', fontSize: 'var(--text-body-sm)',
                        fontWeight: picked ? 800 : 500, padding: '8px 10px',
                        borderRadius: 'var(--radius-pill)', cursor: 'pointer'
                      }}>
                      <Avatar kind="inline" name={m} size={24} />
                      <span style={{ flex: 1 }}>{m}</span>
                      {picked && <Icon name="check" size={16} stroke={2.3} />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {contributors.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: -3 }}>
            <AvatarStack names={contributors} max={2} />
            <span style={{ fontSize: 'var(--text-meta)', color: 'var(--text-caption)' }}>
              with {contributors.join(' & ')}
            </span>
          </div>
        )}

        <textarea ref={ref} rows={2} value={draft} onChange={e => setDraft(e.target.value)}
          placeholder="share what your club got up to"
          style={{
            width: '100%', resize: 'none', border: 'none', outline: 'none', background: 'none',
            fontFamily: 'var(--font-sans)', fontSize: 20, lineHeight: 1.35,
            color: 'var(--text-body)', minHeight: 64
          }} />

        {staged.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {staged.map(s => (
              <div key={s.id} style={{
                display: 'flex', alignItems: 'center', gap: 10,
                border: '1.5px dashed var(--border-quiet)', borderRadius: 'var(--radius-hand-a)',
                padding: '9px 12px', background: 'var(--surface-raised)'
              }}>
                <span style={{ fontSize: 'var(--text-body-sm)', fontWeight: 800 }}>{s.label}</span>
                <span style={{ fontSize: 'var(--text-meta)', color: 'var(--text-muted)' }}>ready to upload</span>
                <button type="button" onClick={() => setStaged(list => list.filter(x => x.id !== s.id))}
                  style={{ marginLeft: 'auto', border: 'none', background: 'none', color: 'var(--text-muted)', fontSize: 'var(--text-meta)', fontWeight: 700, cursor: 'pointer' }}>
                  remove
                </button>
              </div>
            ))}
            <div style={{ fontSize: 'var(--text-micro)', fontWeight: 700, color: 'var(--text-muted)' }}>
              {staged.length} {staged.length === 1 ? 'item' : 'items'} attached · they post together
            </div>
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {TYPES.map(t => <Chip key={t.kind} icon={t.icon} onClick={() => add(t)}>{t.label}</Chip>)}
            <div style={{ position: 'relative' }}>
              <Chip icon="dots" selected={moreOpen} onClick={() => setMoreOpen(o => !o)}>more</Chip>
              {moreOpen && (
                <div style={{
                  position: 'absolute', zIndex: 20, bottom: 'calc(100% + 7px)', left: 0, minWidth: 196,
                  border: 'var(--outline-menu)', background: 'var(--page)',
                  borderRadius: 'var(--radius-hand-md)', padding: 7
                }}>
                  <div style={{ padding: '7px 10px 5px', fontSize: 'var(--text-micro)', fontWeight: 700, color: 'var(--text-muted)' }}>also attach</div>
                  {MORE.map(t => (
                    <button key={t.kind} type="button" onClick={() => add(t)}
                      style={{
                        display: 'flex', width: '100%', alignItems: 'center', gap: 10, textAlign: 'left',
                        border: 'none', background: 'none', color: 'var(--text-strong)',
                        fontSize: 'var(--text-body-sm)', fontWeight: 600, padding: '9px 10px',
                        borderRadius: 'var(--radius-pill)', cursor: 'pointer'
                      }}>
                      <Icon name={t.icon} size={17} />{t.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 14 }}>
            <span style={{ fontSize: 'var(--text-meta)', fontWeight: 700, color: left < 0 ? 'var(--text-strong)' : 'var(--text-muted)' }}>
              {draft.length ? left : limit}
            </span>
            <PlaneButton disabled={!can} onPost={() => {
              onPost && onPost({ text: draft.trim(), club, items: staged, contributors });
              setDraft(''); setStaged([]); setContributors([]);
            }} />
          </div>
        </div>
      </div>
    </section>
  );
}
