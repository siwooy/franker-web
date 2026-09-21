import { useState, type ReactNode } from 'react';
import { Icon } from '@/components/icons/Icon';
import { Avatar } from '@/components/primitives/Avatar';
import { Btn, Field, TextButton } from '@/components/primitives/Controls';
import { Hover } from '@/lib/hover';
import { clubById, useFranker } from '@/state/store';
import { C, EASE, T } from '@/styles/theme';

/** search, what's coming up, and the clubs you don't follow yet */
export function RightRail() {
  const { data, ui, actions } = useFranker();
  const unfollowed = data.clubs.filter((c) => !data.follows.includes(c.id));
  const [adding, setAdding] = useState(false);

  return (
    <aside
      style={{
        flex: '0 1 340px',
        minWidth: 264,
        padding: '26px 26px 40px',
        display: 'flex',
        flexDirection: 'column',
        gap: 22,
        height: '100%',
        overflowY: 'auto',
      }}
    >
      <Hover
        as="label"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          border: `1.5px solid ${C.quiet}`,
          borderRadius: '15px 11px 14px 12px',
          /* the vertical padding moved onto the input itself — the wrapper is a
             div, so the only thing that actually took a click was the 23px-tall
             field inside it */
          padding: '0 14px',
          background: C.tint1,
          transition: T,
          flex: 'none',
        }}
        hoverStyle={{ border: `1.5px solid ${C.ink}` }}
      >
        <Icon name="search" size={17} stroke={2} color={C.quiet} />
        <input
          type="text"
          value={ui.query}
          onChange={(e) => actions.setUi({ query: e.target.value })}
          placeholder="search clubs, posts, people"
          style={{
            border: 'none',
            outline: 'none',
            background: 'none',
            fontSize: 15,
            width: '100%',
            /* the system's floor, on the control that actually receives the tap */
            minHeight: 44,
            color: C.ink,
          }}
        />
      </Hover>

      <section
        style={{
          border: `1.5px solid ${C.quiet}`,
          borderRadius: '18px 13px 16px 14px',
          padding: 18,
          background: C.tint1,
          flex: 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 14 }}>
          <Icon name="calendar" size={18} />
          <div style={{ fontSize: 17, fontWeight: 800 }}>coming up</div>
          {data.clubs.length > 0 && (
            <TextButton style={{ marginLeft: 'auto' }} onClick={() => setAdding((v) => !v)}>
              {adding ? 'cancel' : 'add'}
            </TextButton>
          )}
        </div>

        {adding && <NewSession onDone={() => setAdding(false)} />}

        {data.sessions.length === 0 && !adding && (
          <div style={{ fontSize: 13, color: C.quietText, lineHeight: 1.5 }}>
            {data.clubs.length
              ? 'nothing scheduled.'
              : 'make a club and its sessions land here.'}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {data.sessions.map((s) => {
            const club = clubById(data, s.clubId);
            return (
              <Hover
                key={s.id}
                style={{
                  display: 'block',
                  padding: '8px 10px',
                  margin: '0 -10px',
                  borderRadius: '12px 9px 11px 10px',
                  transition: `background .35s ${EASE.scribble}`,
                }}
                hoverStyle={{ background: 'rgba(255,255,255,.7)' }}
              >
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: C.quietText }}>{s.when}</div>
                  <TextButton style={{ marginLeft: 'auto', padding: '0 2px' }} onClick={() => actions.removeSession(s.id)}>
                    ×
                  </TextButton>
                </div>
                <button
                  type="button"
                  onClick={() => club && actions.openProfile(club.id, true)}
                  style={{
                    display: 'block',
                    textAlign: 'left',
                    border: 'none',
                    background: 'none',
                    padding: 0,
                    fontFamily: 'inherit',
                    fontSize: 15,
                    fontWeight: 800,
                    color: C.ink,
                    cursor: 'pointer',
                  }}
                >
                  {s.what}
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: 3 }}>
                  <Avatar
                    name={club?.name || ''}
                    club
                    fileId={club?.avatarId}
                    size={18}
                    radius="7px 5px 8px 6px"
                    bg={C.soft}
                  />
                  <span
                    style={{
                      fontSize: 13,
                      color: C.quietText,
                      minWidth: 0,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {[club?.name, s.note].filter(Boolean).join(' · ')}
                  </span>
                </div>
              </Hover>
            );
          })}
        </div>
      </section>

      <section
        style={{
          border: `1.5px solid ${C.quiet}`,
          borderRadius: '14px 18px 13px 16px',
          padding: 18,
          background: C.tint1,
          flex: 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 14 }}>
          <Icon name="personPlus" size={18} />
          <div style={{ fontSize: 17, fontWeight: 800 }}>explore clubs</div>
        </div>
        {unfollowed.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {unfollowed.map((c) => (
              <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Avatar
                  name={c.name}
                  club
                  fileId={c.avatarId}
                  size={36}
                  radius="12px 9px 13px 10px"
                  bg={C.soft}
                  title={c.name}
                  onClick={() => actions.openProfile(c.id, true)}
                />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      fontSize: 14,
                      fontWeight: 800,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {c.name}
                  </div>
                  <div style={{ fontSize: 12, color: C.quietText }}>{c.where}</div>
                </div>
                <button
                  type="button"
                  onClick={() => actions.toggleFollow(c.id)}
                  style={{
                    border: `2px solid ${C.ink}`,
                    background: C.ink,
                    color: C.page,
                    fontSize: 13,
                    fontWeight: 800,
                    padding: '7px 13px',
                    borderRadius: '11px 8px 10px 9px',
                    cursor: 'pointer',
                    transition: T,
                  }}
                >
                  follow
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ fontSize: 13, color: C.quietText, lineHeight: 1.5 }}>
            {data.clubs.length
              ? 'you follow every club at your school.'
              : 'no clubs yet.'}
          </div>
        )}
      </section>

      {/* franker is not run by a school and does not speak for one, so the
          footer no longer says it is. two links and the year. */}
      <footer
        style={{ fontSize: 12, fontWeight: 600, color: C.quietText, lineHeight: 1.9, flex: 'none' }}
      >
        <FootLink onClick={() => actions.go('privacy')}>privacy</FootLink>
        {' · '}
        <FootLink onClick={() => actions.go('settings')}>settings</FootLink>
        <br />
        franker · an independent project
      </footer>
    </aside>
  );
}

function FootLink({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <Hover
      as="button"
      type="button"
      onClick={onClick}
      style={{
        border: 'none',
        background: 'none',
        padding: 0,
        fontFamily: 'inherit',
        fontSize: 12,
        fontWeight: 700,
        color: C.quietText,
        cursor: 'pointer',
        transition: `color .35s ${EASE.scribble}`,
      }}
      hoverStyle={{ color: C.ink }}
    >
      {children}
    </Hover>
  );
}

function NewSession({ onDone }: { onDone: () => void }) {
  const { data, actions } = useFranker();
  const [what, setWhat] = useState('');
  const [when, setWhen] = useState('');
  const [note, setNote] = useState('');
  const [clubId, setClubId] = useState(data.postTo || data.clubs[0]?.id || '');

  const add = () => {
    if (!what.trim() || !clubId) return;
    actions.requireMe('add something coming up', () => {
      actions.addSession({ clubId, what: what.trim(), when: when.trim(), note: note.trim() });
      onDone();
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
      <Field
        autoFocus
        value={what}
        onChange={(e) => setWhat(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && add()}
        placeholder="what happens"
        style={{ padding: '9px 12px', fontSize: 14 }}
      />
      <Field
        value={when}
        onChange={(e) => setWhen(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && add()}
        placeholder="sat 9:00 · millbrook creek"
        style={{ padding: '9px 12px', fontSize: 14 }}
      />
      <Field
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && add()}
        placeholder="what to bring"
        style={{ padding: '9px 12px', fontSize: 14 }}
      />
      <select
        value={clubId}
        onChange={(e) => setClubId(e.target.value)}
        style={{
          border: `1.5px solid ${C.quiet}`,
          borderRadius: '12px 9px 11px 10px',
          background: C.tint2,
          padding: '9px 12px',
          fontFamily: 'inherit',
          fontSize: 14,
          fontWeight: 800,
          color: C.ink,
          outline: 'none',
          cursor: 'pointer',
        }}
      >
        {data.clubs.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <div style={{ display: 'flex', gap: 8 }}>
        <Btn size="sm" onClick={add} disabled={!what.trim()}>
          add it
        </Btn>
        <TextButton onClick={onDone}>cancel</TextButton>
      </div>
    </div>
  );
}
