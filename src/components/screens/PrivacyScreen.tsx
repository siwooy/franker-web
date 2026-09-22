import type { ReactNode } from 'react';
import { Btn } from '@/components/primitives/Controls';
import { useFranker } from '@/state/store';
import { C } from '@/styles/theme';

/**
 * What franker stores, who can read it, and how to get it back.
 *
 * Written from what the code actually does rather than from a template. The
 * two facts that matter most are near the top because they are the two that
 * surprise people: posts are readable by anyone on the internet, and messages
 * are not. Both are enforced in the database, in infra/migrations/0007 and
 * 0002 — if either changes, this page changes with it.
 */
export function PrivacyScreen() {
  const { actions, mode } = useFranker();
  const server = mode === 'server';

  if (!server) {
    return (
      <div style={{ padding: '18px 22px 60px', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <P>
          this copy of franker has no server. everything you make is held in this browser and is
          never sent anywhere.
        </P>
        <P>
          clearing your browser data deletes it. settings has an export, which writes the whole lot
          to a json file you keep.
        </P>
        <Btn onClick={() => actions.go('settings')}>settings</Btn>
      </div>
    );
  }

  return (
    <div style={{ padding: '18px 22px 60px', display: 'flex', flexDirection: 'column', gap: 24 }}>
      <P>
        franker is a place for school clubs to post what they have done. this page says what it
        stores and who can read it. it is accurate as of september 2026.
      </P>

      <Block title="what is public">
        <P>
          posts, photos, clips, attachments, activity logs, comments, reactions, poll votes, club
          names and member lists, who follows whom, and every profile — name, @username, picture,
          and what you say you do — can be read by anyone with the address. that includes people who are not signed in
          and automated crawlers. there is no setting that changes this.
        </P>
        <P>do not post anything you would not put on a public noticeboard.</P>
      </Block>

      <Block title="what is private">
        <P>
          messages are readable only by the people in the thread, and files sent inside a thread are
          served by one-off links that only those people can get. your saved posts, your todo list,
          your email address and your password are yours alone.
        </P>
        <P>passwords are stored hashed by the authentication service and are never readable.</P>
      </Block>

      <Block title="what franker collects">
        <P>
          only what you type in: an email address, a password, a username, a display name, and
          anything you post. there is no analytics, no tracking, no advertising, and no third-party
          script on the page.
        </P>
        <P>
          the typeface is fetched from google fonts, so google receives the ip address and browser
          of anyone loading the site. the host serving the site keeps its own request logs.
        </P>
      </Block>

      <Block title="where it is kept">
        <P>
          in a postgres database and file store run by supabase, in sydney, australia. the site
          itself is served by cloudflare. your browser keeps a sign-in token so you stay signed in;
          it is not used for anything else.
        </P>
      </Block>

      <Block title="getting it back, or getting rid of it">
        <P>
          settings has an export that writes everything franker holds about you to a single json
          file.
        </P>
        <P>
          deleting an account is not yet self-service. ask, and it is deleted along with the posts,
          messages and files attached to it.
        </P>
      </Block>

      <Block title="who runs this">
        <P>
          franker is not run by a school, a school district, or anyone acting for one. it is an
          independent project, and no school has approved it or is answerable for it.
        </P>
        <P>
          it is also not a place to report something urgent. if something has gone wrong, tell
          someone in person.
        </P>
      </Block>

      <div style={{ display: 'flex', gap: 10 }}>
        <Btn onClick={() => actions.go('settings')}>settings</Btn>
        <Btn variant="secondary" onClick={() => actions.go('feed')}>
          back to the feed
        </Btn>
      </div>
    </div>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section
      style={{
        border: `1.5px solid ${C.quiet}`,
        borderRadius: '18px 13px 16px 14px',
        padding: '16px 18px',
        background: C.tint1,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <h2 style={{ fontSize: 16, fontWeight: 800, margin: 0, letterSpacing: 'inherit' }}>{title}</h2>
      {children}
    </section>
  );
}

function P({ children }: { children: ReactNode }) {
  return (
    <p style={{ fontSize: 14, lineHeight: 1.6, color: C.soft, margin: 0, textWrap: 'pretty' }}>
      {children}
    </p>
  );
}
