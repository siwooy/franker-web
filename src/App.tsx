import { useEffect } from 'react';
import { Lightbox } from '@/components/overlays/Lightbox';
import { ShareSheet, Toast } from '@/components/overlays/ShareSheet';
import { ClubsScreen } from '@/components/screens/ClubsScreen';
import { ExploreScreen } from '@/components/screens/ExploreScreen';
import { FeedScreen } from '@/components/screens/FeedScreen';
import { FilesScreen, LogsScreen } from '@/components/screens/LogsScreen';
import { MessagesScreen } from '@/components/screens/MessagesScreen';
import { NotificationsScreen } from '@/components/screens/NotificationsScreen';
import { PostScreen } from '@/components/screens/PostScreen';
import { PrivacyScreen } from '@/components/screens/PrivacyScreen';
import { ProfileScreen } from '@/components/screens/ProfileScreen';
import { SavedScreen } from '@/components/screens/SavedScreen';
import { SettingsScreen } from '@/components/screens/SettingsScreen';
import { SetupScreen } from '@/components/screens/SetupScreen';
import { TodoScreen } from '@/components/screens/TodoScreen';
import { SignedOut } from '@/components/primitives/SignedOut';
import { NavRail } from '@/components/shell/NavRail';
import { PhoneTabBar, PhoneTopBar } from '@/components/shell/PhoneBars';
import { RightRail } from '@/components/shell/RightRail';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
import { isLocked } from '@/lib/derive';
import { FrankerProvider, useFranker, type FrankerProps } from '@/state/store';
import { C, FONT } from '@/styles/theme';

export default function App(props: FrankerProps) {
  return (
    <FrankerProvider {...props}>
      <Franker />
    </FrankerProvider>
  );
}

/**
 * Three columns, centred: 270px nav (78px icon-only under 1180px), 640px feed,
 * 340px rail (hidden under 1060px). The window never scrolls — the nav, the
 * rail and the screen header hold still and the middle column scrolls inside
 * them.
 */
function Franker() {
  const { data, ui, props, actions, vw } = useFranker();
  const screen = ui.screen;

  /* Links copied before posts had their own path are `…/#post-<id>`. The store
     routes `/post/<id>` now, so this only has to catch the old shape, send it
     to the same place and drop the hash — links already in somebody's messages
     keep working. */
  useEffect(() => {
    if (ui.booting) return;
    const match = /^#post-(.+)$/.exec(location.hash);
    if (!match) return;
    if (data.posts.some((p) => p.id === match[1])) actions.openPost(match[1]);
    else history.replaceState(null, '', '/');
    // once, after boot
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ui.booting]);

  /* No wall in front of the school's own screens, on purpose: the feed, a club,
     the gallery and search all open without saying who you are, and the sheet
     appears the first time you try to put your name on something.

     A person's own screens are the exception. Messages, notifications, saved,
     todo, logs, files and settings hold nothing for somebody with no name, so
     they say so instead of rendering an empty shell that reads as broken. The
     list lives in lib/derive so the rail and the header agree with this. */
  const locked = isLocked(data, screen);

  /* A locked screen asks on arrival instead of handing you a door to knock on.
     There is nothing behind these screens to browse, so the plate was a step
     that bought nothing: you opened messages, read that messages need a name,
     and pressed a button to be told the same thing again.

     The plate is still underneath, and it is where the explaining happens —
     the sheet is the form and says nothing about why it opened, so the answer
     is the page behind it, for whoever closes the sheet and wants one. The
     effect only runs when the screen does, so that dismissal holds — until you
     go somewhere else and come back, which is a fresh answer to the same
     question. Boot has to finish first: until the session resolves, everybody
     looks signed out. */
  useEffect(() => {
    if (ui.booting || !locked) return;
    actions.setUi({ setupOpen: true, setupReason: screen });
    // closing is the sheet's own business; reopening is not
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, locked, ui.booting]);

  const phone = vw < 720;
  /* messages earns the extra width for its two panes; a locked plate does not,
     so signed out it stays a normal 640 column with the full rail beside it */
  const wide = screen === 'messages' && !phone && !locked;
  const compact = vw < 1180 || (screen === 'messages' && !locked);
  const showRail = props.showRightRail !== false && vw >= 1060 && !phone && !wide;

  return (
    <div
      className="franker-shell"
      style={{
        overflow: 'hidden',
        background: C.page,
        fontFamily: FONT,
        color: C.ink,
        letterSpacing: '-0.01em',
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      {/* fit-content is what centres the three columns on a desktop: the row is
          as wide as nav + feed + rail and no wider. On a phone it was actively
          harmful. There is one column, `main` is width:100% with minWidth:0, and
          100% of a fit-content parent resolves against the children's own
          intrinsic width — so the skeleton, which is two empty boxes and a
          stretched svg with no intrinsic width at all, collapsed the column to a
          narrow strip. Then the posts arrived carrying text, fit-content grew to
          fit them, and the whole page lurched sideways. A phone gets the full
          width it already has. */}
      <div
        style={{
          display: 'flex',
          width: phone ? '100%' : 'fit-content',
          maxWidth: '100%',
          height: '100%',
        }}
      >
        {!phone && <NavRail compact={compact} gap={vw < 900 ? 18 : 30} />}

        <main
          style={{
            width: phone ? '100%' : wide ? 1172 : 640,
            flex: phone ? '1 1 100%' : wide ? '1 1 1172px' : '0 1 640px',
            maxWidth: phone || wide ? '100%' : 640,
            minWidth: phone ? 0 : 430,
            borderRight: phone ? 'none' : `1px solid ${C.hairline}`,
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {phone && <PhoneTopBar />}
          <ScreenHeader />

          <div
            style={{
              flex: 1,
              minHeight: 0,
              /* messages manages its own panes; every other screen just scrolls */
              display: screen === 'messages' && !locked ? 'flex' : 'block',
              flexDirection: 'column',
              overflowY: wide ? 'hidden' : 'auto',
              overflowX: 'hidden',
              paddingBottom: phone ? 58 : 0,
            }}
          >
            {locked ? (
              <SignedOut screen={screen} />
            ) : (
              <>
                {screen === 'feed' && <FeedScreen />}
                {screen === 'explore' && <ExploreScreen />}
                {screen === 'notifications' && <NotificationsScreen />}
                {screen === 'saved' && <SavedScreen />}
                {screen === 'settings' && <SettingsScreen />}
                {screen === 'privacy' && <PrivacyScreen />}
                {screen === 'clubs' && <ClubsScreen />}
                {/* gallery is a section of explore now, so /gallery routes there
                    and nothing renders a gallery screen of its own */}
                {screen === 'gallery' && <ExploreScreen />}
                {screen === 'logs' && <LogsScreen />}
                {screen === 'files' && <FilesScreen />}
                {screen === 'profile' && <ProfileScreen />}
                {screen === 'post' && <PostScreen />}
                {screen === 'messages' && <MessagesScreen phone={phone} />}
                {screen === 'todo' && <TodoScreen />}
              </>
            )}
          </div>
        </main>

        {showRail && <RightRail />}
      </div>

      <ShareSheet />
      <Lightbox />
      <Toast />
      {ui.setupOpen && <SetupScreen />}
      {phone && <PhoneTabBar />}
    </div>
  );
}
