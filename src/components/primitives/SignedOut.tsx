import { Btn } from '@/components/primitives/Controls';
import type { Screen } from '@/data/types';
import { useFranker } from '@/state/store';
import { C } from '@/styles/theme';

/**
 * What a screen says when nobody has said who they are.
 *
 * Every one of these screens is somebody's, not the school's — your messages,
 * your notifications, the todo list of the clubs you are in. Signed out they
 * have nothing to show and never will, so they say what they hold and how to
 * get in, rather than sitting there empty and reading as broken.
 *
 * `reason` is the same sentence said to the sheet, which opens itself the
 * moment one of these screens does. The plate is what is left behind if you
 * close it, so the two have to agree about which screen you are standing on.
 */
const COPY: Partial<Record<Screen, { title: string; note: string; reason: string }>> = {
  messages: {
    title: 'messages are between people',
    note: 'dms and club rooms need to know who you are. sign in and every conversation follows you to whatever you next pick up.',
    reason: 'open your messages',
  },
  notifications: {
    title: 'nothing has happened to you yet',
    note: 'likes, replies, invitations and being added to a club all land here — once there is a you for them to land on.',
    reason: 'see what has happened to you',
  },
  saved: {
    title: 'saved is yours alone',
    note: 'the bookmark under a post keeps it here. nobody else can see what you saved, which is why it waits until you sign in.',
    reason: 'open what you saved',
  },
  todo: {
    title: 'todo belongs to your clubs',
    note: 'what a club has to do is kept by the people in it. join one, or start one, and its list is here.',
    reason: 'see what your clubs have to do',
  },
  logs: {
    title: 'logs belong to your clubs',
    note: 'every activity log written across the clubs you are in, in one place — once you are in one.',
    reason: "read your clubs' logs",
  },
  files: {
    title: 'files belong to your clubs',
    note: 'every photo, clip and attachment posted to the clubs you are in. sign in to see yours.',
    reason: "open your clubs' files",
  },
  settings: {
    title: 'there is no account yet',
    note: 'your username, email and password live here, along with exporting everything you have made.',
    reason: 'open your settings',
  },
};

/** what the sheet says it is standing in the way of, when a locked screen opens it */
export function lockedReason(screen: Screen): string {
  return COPY[screen]?.reason || 'open this';
}

/**
 * A door, not an empty container — so it is a filled surface with a hairline
 * rather than the dashed outline `EmptyCard` uses for "something will go here".
 *
 * It is the second thing you see rather than the first: the sheet opens with
 * the screen and this is underneath it, for anyone who closes the sheet and
 * wants to know what they just turned down.
 */
export function SignedOut({ screen }: { screen: Screen }) {
  const { actions, mode } = useFranker();
  const copy = COPY[screen] || {
    title: 'this one is yours',
    note: 'sign in and it is here.',
  };

  return (
    <div style={{ padding: 22 }}>
      <div
        style={{
          background: C.tint2,
          border: `1.5px solid ${C.hairline}`,
          borderRadius: '19px 13px 17px 15px',
          padding: '30px 26px 28px',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 17, fontWeight: 800, lineHeight: 1.3 }}>{copy.title}</div>
        <div
          style={{
            fontSize: 13.5,
            color: C.quietText,
            marginTop: 7,
            lineHeight: 1.55,
            maxWidth: 380,
            marginInline: 'auto',
          }}
        >
          {copy.note}
        </div>

        <div style={{ marginTop: 18, display: 'flex', justifyContent: 'center' }}>
          {/* the sheet leads with sign in, so the button that opens it says so;
              on this device there is no signing in, only a name */}
          <Btn onClick={actions.openMe} style={{ minHeight: 44 }}>
            {mode === 'server' ? 'sign in' : 'say who you are'}
          </Btn>
        </div>

        <div style={{ fontSize: 12.5, color: C.quietText, marginTop: 12 }}>
          {mode === 'server'
            ? 'anyone can make an account. clubs are what you are invited to.'
            : 'a name is all it takes — everything stays on this device.'}
        </div>
      </div>
    </div>
  );
}
