import { TextButton } from '@/components/primitives/Controls';
import type { ID } from '@/data/types';
import { doorState, inviteFor, requestFor } from '@/lib/derive';
import { clubById, useFranker } from '@/state/store';
import { C, T } from '@/styles/theme';

/**
 * The door into a club. Four states and one place that decides between them,
 * so the club page, the clubs list and explore cannot tell you different
 * things about the same club.
 *
 * `canAsk` is off everywhere but the club's own page. Asking to join is a
 * decision about a particular club, and a list of clubs with an "ask to join"
 * button on every row invites you to fire them off without opening any of
 * them. An invitation waiting for you, and a request you have already sent,
 * still show in a list: both are a state you are in rather than an action
 * being pushed at you.
 *
 * On this device there are no other accounts to be invited by, so there is no
 * door — everything on a local build is already yours.
 */
export function JoinButton({
  clubId,
  size = 'md',
  canAsk = false,
}: {
  clubId: ID;
  size?: 'sm' | 'md';
  canAsk?: boolean;
}) {
  const { data, actions, mode } = useFranker();
  if (mode !== 'server') return null;

  /* nothing to ask of the school: you are already in it and always were */
  if (clubById(data, clubId)?.general) return null;

  const state = doorState(data, clubId);
  if (state === 'member') return null;
  if (state === 'open' && !canAsk) return null;

  const invite = inviteFor(data, clubId);
  const request = requestFor(data, clubId);
  const small = size === 'sm';

  const shape = {
    border: `1.5px solid ${C.ink}`,
    fontSize: small ? 13 : 14,
    fontWeight: 800,
    padding: small ? '7px 13px' : '9px 16px',
    borderRadius: small ? '11px 8px 10px 9px' : '14px 10px 13px 11px',
    minHeight: 44,
    cursor: 'pointer',
    transition: T,
    fontFamily: 'inherit',
  } as const;

  if (state === 'invited' && invite) {
    return (
      <span style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 'none' }}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            actions.answerInvite(invite.id, true);
          }}
          style={{ ...shape, background: C.ink, color: C.page }}
        >
          join
        </button>
        <TextButton
          onClick={(e) => {
            e.stopPropagation();
            actions.answerInvite(invite.id, false);
          }}
        >
          no thanks
        </TextButton>
      </span>
    );
  }

  /* An asked-for club stays asked until somebody answers. Clicking again takes
     the request back, which is the only thing left to do with it. */
  if (state === 'requested' && request) {
    return (
      <button
        type="button"
        title="take your request back"
        onClick={(e) => {
          e.stopPropagation();
          actions.answerRequest(request.id, false);
        }}
        style={{ ...shape, background: 'none', color: C.ink, flex: 'none' }}
      >
        asked
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        actions.requestToJoin(clubId);
      }}
      style={{ ...shape, background: C.ink, color: C.page, flex: 'none' }}
    >
      ask to join
    </button>
  );
}
