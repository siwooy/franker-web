import { Icon } from '@/components/icons/Icon';
import { Avatar } from '@/components/primitives/Avatar';
import type { Screen } from '@/data/types';
import { openTodoCount, unreadTotal, unseenCount } from '@/lib/derive';
import { Hover } from '@/lib/hover';
import { me as meOf, useFranker } from '@/state/store';
import { C, EASE, T } from '@/styles/theme';
import { PHONE_NAV, activeNavKey } from './nav-model';

/** phone only: avatar, mark, compose — pinned above the screen header */
export function PhoneTopBar() {
  const { data, actions } = useFranker();
  const me = meOf(data);
  return (
    <div
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 31,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '11px 16px',
        /* flat, not blurred: these bars only ever render on a phone, the veil
           was 94% opaque anyway, and a backdrop-filter on a bar that is pinned
           over a scrolling list is re-blurred every frame */
        background: C.page,
        borderBottom: `1px solid ${C.hairline}`,
      }}
    >
      <Avatar
        name={me?.name || 'you'}
        fileId={me?.avatarId}
        size={34}
        radius="12px 9px 13px 10px"
        bg={C.ink}
        onClick={actions.openMe}
      />
      <img src="/logo-f.png" alt="franker" style={{ height: 30, width: 30, margin: '0 auto' }} />
      <Hover
        as="button"
        type="button"
        aria-label="post"
        onClick={actions.goPost}
        style={{
          width: 34,
          height: 34,
          flex: 'none',
          display: 'grid',
          placeItems: 'center',
          border: `1.5px solid ${C.ink}`,
          background: 'none',
          color: C.ink,
          borderRadius: '12px 9px 13px 10px',
          cursor: 'pointer',
          transition: T,
        }}
        hoverStyle={{ background: C.ink, color: C.page }}
      >
        <Icon name="pen" size={18} stroke={2} />
      </Hover>
    </div>
  );
}

/** phone only: the fixed five-target tab bar */
export function PhoneTabBar() {
  const { data, ui, actions } = useFranker();
  const active = activeNavKey(ui.screen);
  const unread = unreadTotal(data);
  const todos = openTodoCount(data);
  const unseen = unseenCount(data);

  return (
    <nav
      style={{
        position: 'fixed',
        zIndex: 50,
        left: 0,
        right: 0,
        bottom: 0,
        height: 58,
        display: 'flex',
        alignItems: 'center',
        background: C.page,
        borderTop: `1px solid ${C.hairline}`,
      }}
    >
      {PHONE_NAV.map((item) => {
        const on = active === item.key;
        const dot =
          item.key === 'messages'
            ? unread > 0
            : item.key === 'todo'
              ? todos > 0
              : item.key === 'notifications'
                ? unseen > 0
                : false;
        return (
          <button
            key={item.key}
            type="button"
            aria-label={item.label}
            onClick={() =>
              item.key === 'you' ? actions.openMe() : actions.go(item.key as Screen)
            }
            style={{
              flex: 1,
              display: 'grid',
              placeItems: 'center',
              height: '100%',
              border: 'none',
              background: 'none',
              color: on ? C.ink : C.quietText,
              cursor: 'pointer',
              transition: `color .35s ${EASE.scribble}`,
            }}
          >
            <span
              style={{
                position: 'relative',
                display: 'grid',
                placeItems: 'center',
                width: 44,
                height: 38,
                borderRadius: item.radius,
                background: on ? 'rgba(255,255,255,.72)' : 'none',
                transition: `background .35s ${EASE.scribble}`,
              }}
            >
              <Icon name={item.icon} size={24} stroke={on ? 2.4 : 2} />
              {dot && (
                <span
                  style={{
                    position: 'absolute',
                    top: 5,
                    right: 7,
                    width: 8,
                    height: 8,
                    background: C.ink,
                    border: `1.5px solid ${C.page}`,
                    borderRadius: '4px 3px 4px 3px',
                  }}
                />
              )}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
