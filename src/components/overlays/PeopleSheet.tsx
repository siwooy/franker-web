import { Avatar } from '@/components/primitives/Avatar';
import { Icon } from '@/components/icons/Icon';
import type { Club, Person } from '@/data/types';
import { Hover } from '@/lib/hover';
import { plural } from '@/lib/format';
import {
  clubById,
  followersOf,
  followingOf,
  nameOf,
  personById,
  useFranker,
} from '@/state/store';
import { C, EASE, T } from '@/styles/theme';

/**
 * The list behind a count.
 *
 * Instagram's move, and the reason it works: the number is the interesting
 * part until the moment you want the names, and then it is the only thing in
 * the way. Tapping "12 followers" opens them, and every row is a door to that
 * profile.
 *
 * A sheet rather than a screen, because it is a detour and not a destination —
 * the same call the lightbox and the share sheet already make. Following holds
 * clubs as well as people: a club cannot follow anything, but a person follows
 * both, and splitting that into two lists would be tidier than it is useful.
 */
export function PeopleSheet() {
  const { data, ui, actions } = useFranker();
  if (!ui.peopleOf) return null;

  const subject = ui.peopleOf;
  const followers = ui.peopleKind === 'followers';
  const list = followers ? followersOf(data, subject) : null;
  const following = followers ? null : followingOf(data, subject);
  const total = list ? list.length : (following?.people.length || 0) + (following?.clubs.length || 0);

  return (
    <div
      onClick={actions.closePeople}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 65,
        background: 'rgba(68,68,68,.72)',
        backdropFilter: 'blur(5px)',
        display: 'grid',
        placeItems: 'center',
        padding: 22,
        cursor: 'pointer',
        animation: `frankerFadeIn .22s ${EASE.settle} both`,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 420,
          maxHeight: '78vh',
          display: 'flex',
          flexDirection: 'column',
          background: C.page,
          border: `1.5px solid ${C.ink}`,
          borderRadius: '19px 14px 17px 15px',
          cursor: 'default',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '16px 18px 14px',
            borderBottom: `1px solid ${C.hairline}`,
            flex: 'none',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 17, fontWeight: 800 }}>
              {followers ? 'followers' : 'following'}
            </div>
            <div
              style={{
                fontSize: 13,
                color: C.quietText,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {nameOf(data, subject)}
            </div>
          </div>
          <Hover
            as="button"
            type="button"
            onClick={actions.closePeople}
            aria-label="close"
            style={{
              marginLeft: 'auto',
              flex: 'none',
              display: 'grid',
              placeItems: 'center',
              width: 44,
              height: 44,
              border: `1.5px solid ${C.quiet}`,
              borderRadius: '13px 10px 12px 11px',
              background: 'none',
              color: C.quietText,
              fontFamily: 'inherit',
              fontSize: 19,
              fontWeight: 800,
              lineHeight: 1,
              cursor: 'pointer',
              transition: T,
            }}
            hoverStyle={{ border: `1.5px solid ${C.ink}`, color: C.ink }}
          >
            ×
          </Hover>
        </div>

        <div style={{ overflowY: 'auto', padding: 8 }}>
          {total === 0 && (
            <div style={{ padding: '22px 12px 26px', textAlign: 'center' }}>
              <div style={{ fontSize: 14, fontWeight: 800 }}>
                {followers ? 'nobody yet' : 'not following anyone yet'}
              </div>
              <div style={{ fontSize: 13, color: C.quietText, marginTop: 5, lineHeight: 1.5 }}>
                {followers
                  ? 'the follow button on this page is how it starts.'
                  : 'following a club puts its posts in the your-clubs tab.'}
              </div>
            </div>
          )}

          {list?.map((p) => <Row key={p.id} who={p} />)}

          {following?.people.map((p) => <Row key={p.id} who={p} />)}
          {!!following?.clubs.length && !!following?.people.length && (
            <div style={{ padding: '10px 12px 4px', fontSize: 12, fontWeight: 700, color: C.quietText }}>
              {plural(following.clubs.length, 'club', 'clubs')}
            </div>
          )}
          {following?.clubs.map((c) => <Row key={c.id} who={c} club />)}
        </div>
      </div>
    </div>
  );
}

/** one name, and the way to their page */
function Row({ who, club = false }: { who: Person | Club; club?: boolean }) {
  const { data, actions } = useFranker();
  const me = data.meId;
  const mine = data.follows.includes(who.id);
  const isYou = !club && who.id === me;
  const sub = club
    ? (clubById(data, who.id)?.where || plural(clubById(data, who.id)?.memberIds.length || 0, 'member', 'members'))
    : personById(data, who.id)?.handle || '';

  return (
    <Hover
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '9px 10px',
        minHeight: 44,
        borderRadius: '13px 10px 12px 11px',
        transition: `background .3s ${EASE.scribble}`,
      }}
      hoverStyle={{ background: C.tint2 }}
    >
      <Avatar
        name={who.name}
        club={club}
        fileId={who.avatarId}
        size={38}
        radius={club ? '14px 11px 13px 12px' : '13px 10px 14px 11px'}
        onClick={() => {
          actions.closePeople();
          actions.openProfile(who.id, club);
        }}
      />
      <Hover
        as="button"
        type="button"
        onClick={() => {
          actions.closePeople();
          actions.openProfile(who.id, club);
        }}
        style={{
          flex: 1,
          minWidth: 0,
          textAlign: 'left',
          border: 'none',
          background: 'none',
          padding: 0,
          fontFamily: 'inherit',
          cursor: 'pointer',
          color: C.ink,
        }}
        hoverStyle={{ color: C.soft }}
      >
        <span
          style={{
            display: 'block',
            fontSize: 15,
            fontWeight: 800,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {who.name}
        </span>
        {!!sub && (
          <span
            style={{
              display: 'block',
              fontSize: 13,
              color: C.quietText,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {sub}
          </span>
        )}
      </Hover>

      {/* no follow button against your own name — there is nothing to do with it */}
      {!isYou && !!me && (
        <button
          type="button"
          onClick={() => actions.toggleFollow(who.id)}
          style={{
            flex: 'none',
            border: `1.5px solid ${C.ink}`,
            background: mine ? 'none' : C.ink,
            color: mine ? C.ink : C.page,
            fontFamily: 'inherit',
            fontSize: 13,
            fontWeight: 800,
            padding: '8px 13px',
            minHeight: 44,
            borderRadius: '11px 8px 10px 9px',
            cursor: 'pointer',
            transition: T,
          }}
        >
          {mine ? 'following' : 'follow'}
        </button>
      )}
      {isYou && (
        <span style={{ flex: 'none', fontSize: 13, fontWeight: 700, color: C.quietText, paddingRight: 4 }}>
          <Icon name="person" size={15} stroke={2} />
        </span>
      )}
    </Hover>
  );
}
