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
 * This is also where the explaining happens now. The sheet opens the moment
 * one of these screens does and says nothing about why — it is the form and
 * nothing else — so the answer is the page it opened over.
 */
const COPY: Partial<Record<Screen, { title: string; note: string }>> = {
  messages: {
    title: 'sign in to see your messages',
    note: 'direct messages, groups and club rooms are readable only by the people in them.',
  },
  notifications: {
    title: 'sign in to see your notifications',
    note: 'likes, replies, invitations and club activity appear here.',
  },
  saved: {
    title: 'sign in to see your saved posts',
    note: 'only you can see what you save.',
  },
  todo: {
    title: 'sign in to see your todo list',
    note: 'each club keeps its own list of what needs doing.',
  },
  logs: {
    title: "sign in to see your clubs' logs",
    note: 'activity logs from the clubs you are in.',
  },
  files: {
    title: "sign in to see your clubs' files",
    note: 'photos, clips and attachments from the clubs you are in.',
  },
  settings: {
    title: 'sign in to open settings',
    note: 'your username, email, password and data export are here.',
  },
};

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
    title: 'sign in to see this',
    note: 'this screen is yours, and there is no you yet.',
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
            ? 'anyone can make an account. clubs are joined by invitation or request.'
            : 'everything stays on this device.'}
        </div>
      </div>
    </div>
  );
}
