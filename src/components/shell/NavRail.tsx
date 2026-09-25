import { Icon } from '@/components/icons/Icon';
import { Logo } from '@/components/primitives/Logo';
import { Avatar } from '@/components/primitives/Avatar';
import type { Screen } from '@/data/types';
import { PERSONAL, openTodoCount, unreadTotal, unseenCount } from '@/lib/derive';
import { plural } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { me as meOf, useFranker } from '@/state/store';
import { C, EASE, T } from '@/styles/theme';
import { NAV, activeNavKey } from './nav-model';

/**
 * The two rail widths, and the one rule that matters about them: folding must
 * not move anything. The left padding is the same either way, so the icons
 * stay in one column; and App.tsx gives the middle column exactly the width
 * the labels and the right rail give up, so the total width never changes and
 * the rail's own left edge holds still.
 */
export const RAIL = 270;
export const RAIL_COMPACT = 88;

interface NavRailProps {
  /** folded to icons: under 1180px, or any time messages needs the width */
  compact: boolean;
  /** tightens to 18px under 900px */
  gap: number;
}

export function NavRail({ compact, gap }: NavRailProps) {
  const { data, ui, actions } = useFranker();
  const active = activeNavKey(ui.screen);
  const label = compact ? 'none' : 'block';
  const me = meOf(data);
  const unread = unreadTotal(data);
  const todos = openTodoCount(data);
  const unseen = unseenCount(data);

  /* Folding, not re-laying-out. The compact rail used to centre its items in a
     78px column with 12px of padding, which slid every icon about eleven pixels
     left on the way in and back on the way out — the rail appeared to shuffle
     sideways rather than close. Left padding, alignment and item padding are
     now identical in both states, so the icon column sits at the same x either
     way and the only thing that changes is whether the labels are there. RAIL
     and RAIL_COMPACT keep the total row width equal, so nothing to the right of
     it moves either. */
  return (
    <nav
      style={{
        display: 'flex',
        width: compact ? RAIL_COMPACT : RAIL,
        flex: 'none',
        padding: compact ? '24px 12px 26px 28px' : '24px 24px 26px 28px',
        flexDirection: 'column',
        gap,
        height: '100%',
        borderRight: `1px solid ${C.hairline}`,
        alignItems: 'stretch',
        overflowY: 'auto',
        overflowX: 'hidden',
      }}
    >
      <a
        href="#"
        title="franker"
        style={{ display: 'block', padding: '6px 4px', flex: 'none' }}
        onClick={(e) => {
          e.preventDefault();
          actions.go('feed');
        }}
      >
        {/* the strokes themselves rather than a picture of them, written in
            as the page arrives */}
        {compact ? (
          <Logo mark height={40} trace style={{ margin: '2px auto' }} />
        ) : (
          <Logo height={40} trace style={{ display: label }} />
        )}
      </a>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: -6, flex: 'none' }}>
        {NAV.map((item) => {
          const dot =
            item.key === 'messages'
              ? unread > 0
              : item.key === 'todo'
                ? todos > 0
                : item.key === 'notifications'
                  ? unseen > 0
                  : false;
          /* signed out, the screens that are yours rather than the school's are
             drawn in the quiet tone — so the rail says which ones are waiting on
             a name before you click one and find out */
          const locked = !me && PERSONAL.has(item.key as Screen);
          return (
            <Hover
              key={item.key}
              as="a"
              href="#"
              onClick={(e: React.MouseEvent) => {
                e.preventDefault();
                if (item.key === 'you') actions.openMe();
                else actions.go(item.key as Screen);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 13,
                fontSize: 20,
                fontWeight: active === item.key ? 800 : 400,
                padding: '10px 12px',
                borderRadius: item.radius,
                background: active === item.key ? C.tint2 : 'none',
                color: locked ? C.quietText : C.ink,
                textDecoration: 'none',
                transition: T,
              }}
              hoverStyle={{ background: C.ink, color: C.page }}
            >
              <span style={{ position: 'relative', display: 'grid', placeItems: 'center', flex: 'none' }}>
                <Icon name={item.icon} size={21} stroke={2.05} />
                {dot && (
                  <span
                    style={{
                      position: 'absolute',
                      top: -2,
                      right: -3,
                      width: 8,
                      height: 8,
                      background: 'currentColor',
                      border: `1.5px solid ${C.page}`,
                      borderRadius: '4px 3px 4px 3px',
                    }}
                  />
                )}
              </span>
              <span style={{ display: label }}>{item.label}</span>
            </Hover>
          );
        })}
      </div>

      <Hover
        as="button"
        type="button"
        onClick={actions.goPost}
        style={{
          display: 'flex',
          alignItems: 'center',
          /* folded, the pen lines up with the icons above it instead of
             centring itself in a narrower box and moving */
          justifyContent: compact ? 'flex-start' : 'center',
          gap: 10,
          flex: 'none',
          border: `2px solid ${C.ink}`,
          background: C.ink,
          color: C.page,
          fontSize: 17,
          fontWeight: 800,
          padding: compact ? '13px 10px' : '13px 18px',
          borderRadius: '16px 11px 15px 12px',
          cursor: 'pointer',
          transition: T,
        }}
        hoverStyle={{ background: C.page, color: C.ink }}
      >
        <Icon name="pen" size={19} stroke={2} />
        <span style={{ display: label }}>post</span>
      </Hover>

      {/* Signed out this is the only standing invitation to say who you are —
          everything else waits until you try to do something. */}
      <Hover
        onClick={actions.openMe}
        style={{
          marginTop: 'auto',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          flex: 'none',
          padding: '10px 12px',
          borderRadius: '14px 10px 12px 13px',
          cursor: 'pointer',
          transition: `background .35s ${EASE.scribble}`,
        }}
        hoverStyle={{ background: C.tint2 }}
      >
        <Avatar name={me?.name || 'you'} fileId={me?.avatarId} size={38} radius="13px 10px 14px 11px" />
        <div style={{ minWidth: 0, display: label }}>
          <div
            style={{
              fontSize: 15,
              fontWeight: 800,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {me?.name || 'not signed in'}
          </div>
          <div style={{ fontSize: 13, color: C.quietText }}>
            {me
              ? `${me.handle} · ${plural(data.follows.filter((f) => data.clubs.some((c) => c.id === f)).length, 'club', 'clubs')}`
              : 'sign in'}
          </div>
        </div>
      </Hover>
    </nav>
  );
}
