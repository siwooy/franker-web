import { Icon } from '@/components/icons/Icon';
import { Avatar } from '@/components/primitives/Avatar';
import { Logo } from '@/components/primitives/Logo';
import type { Screen } from '@/data/types';
import { openTodoCount, unreadTotal, unseenCount } from '@/lib/derive';
import { scrollToTop } from '@/lib/motion';
import { me as meOf, useFranker } from '@/state/store';
import { C, EASE } from '@/styles/theme';
import { PHONE_NAV, activeNavKey } from './nav-model';

/* a 44px target around something drawn smaller */
const TAP = {
  width: 44,
  height: 44,
  display: 'grid',
  placeItems: 'center',
  border: 'none',
  background: 'none',
  padding: 0,
  cursor: 'pointer',
} as const;

/**
 * Phone only: you, the wordmark, and a pen. The whole word now, written in on
 * arrival, where there used to be a lone "f" — the one place a phone shows the
 * name at all. 50 tall rather than 57, with no rule of its own under it (the
 * screen header below has one), and every control still a 44px target where
 * what you see is smaller. It slides away with the screen header as you scroll
 * down and comes back the moment you scroll up (App).
 */
export function PhoneTopBar({ logoRef }: { logoRef?: (el: SVGSVGElement | null) => void }) {
  const { data, ui, actions } = useFranker();
  const me = meOf(data);
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '44px 1fr 44px',
        alignItems: 'center',
        height: 50,
        padding: '0 6px',
        /* flat, not blurred: a backdrop-filter on a bar pinned over a
           scrolling list is re-blurred every frame */
        background: C.page,
      }}
    >
      <button type="button" aria-label="you" onClick={actions.openMe} style={TAP}>
        <Avatar name={me?.name || 'you'} fileId={me?.avatarId} size={32} radius="12px 9px 13px 10px" bg={C.ink} />
      </button>
      {/* a tap on the word goes home — or to the top, when home is where you are */}
      <button
        type="button"
        aria-label="franker"
        onClick={() => (ui.screen === 'feed' ? scrollToTop() : actions.go('feed'))}
        style={{ ...TAP, width: 'auto', justifySelf: 'center', padding: '0 10px' }}
      >
        <Logo height={32} trace svgRef={logoRef} />
      </button>
      <button type="button" aria-label="post" onClick={actions.goPost} style={TAP}>
        <span
          style={{
            width: 32,
            height: 32,
            display: 'grid',
            placeItems: 'center',
            border: `1.5px solid ${C.ink}`,
            color: C.ink,
            borderRadius: '12px 9px 13px 10px',
          }}
        >
          <Icon name="pen" size={17} stroke={2} />
        </span>
      </button>
    </div>
  );
}

/** phone only: the fixed five-target tab bar */
export function PhoneTabBar() {
  const { data, ui, actions } = useFranker();
  const me = meOf(data);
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
        /* clear of the home indicator on a phone that has one */
        height: 'calc(58px + env(safe-area-inset-bottom, 0px))',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        display: 'flex',
        alignItems: 'stretch',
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
              {item.key === 'you' && me ? (
                /* your own face; outlined in ink while it is where you are */
                <Avatar
                  name={me.name}
                  fileId={me.avatarId}
                  size={28}
                  radius="10px 8px 11px 9px"
                  bg={C.ink}
                  border={on ? `2px solid ${C.ink}` : `2px solid transparent`}
                />
              ) : (
                <Icon name={item.icon} size={24} stroke={on ? 2.4 : 2} />
              )}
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
