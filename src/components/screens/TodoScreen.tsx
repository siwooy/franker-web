import { Icon } from '@/components/icons/Icon';
import { Avatar } from '@/components/primitives/Avatar';
import { Btn, EmptyCard, Field, TextButton } from '@/components/primitives/Controls';
import { ago, plural, rad } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { clubById, useFranker } from '@/state/store';
import { C, EASE, T } from '@/styles/theme';

/** what your clubs still owe — checkable, removable, nothing else */
export function TodoScreen() {
  const { data, ui, actions } = useFranker();
  const open = data.todos.filter((t) => !t.done).length;
  const done = data.todos.filter((t) => t.done).length;
  const canAdd = !!ui.todoDraft.trim() && data.clubs.length > 0;
  const club = ui.todoClub || data.postTo || data.clubs[0]?.id || null;

  if (!data.clubs.length) {
    return (
      <EmptyCard
        title="a todo belongs to a club"
        note="make a club first — every task is tagged with the club that owes it."
        action={<Btn onClick={() => actions.go('clubs')}>new club</Btn>}
      />
    );
  }

  return (
    <div style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4, flexWrap: 'wrap' }}>
        <Field
          value={ui.todoDraft}
          onChange={(e) => actions.setUi({ todoDraft: e.target.value })}
          onKeyDown={(e) => e.key === 'Enter' && actions.addTodo()}
          placeholder="add something your club needs to do"
        />
        <select
          value={club || ''}
          onChange={(e) => actions.setUi({ todoClub: e.target.value })}
          style={{
            flex: 'none',
            border: `1.5px solid ${C.quiet}`,
            borderRadius: '12px 9px 11px 10px',
            background: C.tint2,
            padding: '12px 12px',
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
        <Btn onClick={actions.addTodo} disabled={!canAdd}>
          add
        </Btn>
      </div>

      {data.todos.length === 0 ? (
        <div style={{ fontSize: 13, color: C.quietText, lineHeight: 1.5, padding: '10px 2px 40px' }}>
          nothing on the list. permission slips, spare parts, write-ups — whatever the club owes.
        </div>
      ) : (
        <>
          {data.todos.map((t, i) => {
            const c = clubById(data, t.clubId);
            return (
              <Hover
                key={t.id}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 13,
                  border: `1.5px solid ${t.done ? 'rgba(173,173,173,.5)' : C.quiet}`,
                  borderRadius: rad(i),
                  background: t.done ? 'none' : 'rgba(255,255,255,.55)',
                  padding: '14px 16px',
                  transition: `border-color .35s ${EASE.scribble}`,
                }}
                hoverStyle={{ border: `1.5px solid ${C.ink}` }}
              >
                <button
                  type="button"
                  onClick={() => actions.toggleTodo(t.id)}
                  aria-label={t.done ? 'mark as not done' : 'mark as done'}
                  style={{
                    flex: 'none',
                    width: 24,
                    height: 24,
                    marginTop: 1,
                    display: 'grid',
                    placeItems: 'center',
                    border: `1.5px solid ${t.done ? C.ink : C.quiet}`,
                    background: t.done ? C.ink : 'none',
                    color: C.page,
                    borderRadius: '9px 7px 10px 8px',
                    cursor: 'pointer',
                    transition: T,
                  }}
                >
                  {t.done && <Icon name="check" size={15} stroke={2.4} />}
                </button>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 15,
                      fontWeight: 800,
                      color: t.done ? C.quietText : C.ink,
                      textDecoration: t.done ? 'line-through' : 'none',
                      lineHeight: 1.4,
                    }}
                  >
                    {t.title}
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 9,
                      marginTop: 6,
                      flexWrap: 'wrap',
                    }}
                  >
                    <span
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 7,
                        fontSize: 12,
                        fontWeight: 800,
                        color: C.soft,
                      }}
                    >
                      <Avatar
                        name={c?.name || ''}
                        club
                        fileId={c?.avatarId}
                        size={20}
                        radius="8px 6px 9px 7px"
                        bg={C.quiet}
                      />
                      {c?.name || 'a club'}
                    </span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: C.quietText }}>
                      · {t.done && t.doneAt ? `done ${ago(t.doneAt)}` : `added ${ago(t.createdAt)}`}
                    </span>
                  </div>
                </div>

                <TextButton onClick={() => actions.removeTodo(t.id)}>remove</TextButton>
              </Hover>
            );
          })}

          <div style={{ padding: '14px 2px 40px', fontSize: 13, fontWeight: 700, color: C.quietText }}>
            {open
              ? `${plural(open, 'thing', 'things')} left · ${done} done`
              : 'everything on the list is done'}
          </div>
        </>
      )}
    </div>
  );
}
