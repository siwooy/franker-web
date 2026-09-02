import { useEffect } from 'react';
import { Lightbox } from '@/components/overlays/Lightbox';
import { ShareSheet, Toast } from '@/components/overlays/ShareSheet';
import { ClubsScreen } from '@/components/screens/ClubsScreen';
import { ExploreScreen } from '@/components/screens/ExploreScreen';
import { FeedScreen } from '@/components/screens/FeedScreen';
import { GalleryScreen } from '@/components/screens/GalleryScreen';
import { FilesScreen, LogsScreen } from '@/components/screens/LogsScreen';
import { MessagesScreen } from '@/components/screens/MessagesScreen';
import { NotificationsScreen } from '@/components/screens/NotificationsScreen';
import { PostScreen } from '@/components/screens/PostScreen';
import { ProfileScreen } from '@/components/screens/ProfileScreen';
import { SavedScreen } from '@/components/screens/SavedScreen';
import { SettingsScreen } from '@/components/screens/SettingsScreen';
import { SetupScreen } from '@/components/screens/SetupScreen';
import { TodoScreen } from '@/components/screens/TodoScreen';
import { NavRail } from '@/components/shell/NavRail';
import { PhoneTabBar, PhoneTopBar } from '@/components/shell/PhoneBars';
import { RightRail } from '@/components/shell/RightRail';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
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

  /* a copied post link opens that post — once whatever holds the posts has answered */
  useEffect(() => {
    if (ui.booting) return;
    const match = /^#post-(.+)$/.exec(location.hash);
    if (!match) return;
    if (data.posts.some((p) => p.id === match[1])) actions.openPost(match[1]);
    history.replaceState(null, '', location.pathname + location.search);
    // once, after boot
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ui.booting]);

  /* No wall here on purpose. You can read the feed, open a club, look at the
     gallery and search without saying who you are; the sheet appears the first
     time you try to put your name on something. */
  const phone = vw < 720;
  const wide = screen === 'messages' && !phone;
  const compact = vw < 1180 || screen === 'messages';
  const showRail = props.showRightRail !== false && vw >= 1060 && !phone && !wide;
  const tileHeight = Math.round(((phone ? Math.min(vw, 640) : 640) - 6) / 3);

  return (
    <div
      style={{
        height: '100dvh',
        overflow: 'hidden',
        background: C.page,
        fontFamily: FONT,
        color: C.ink,
        letterSpacing: '-0.01em',
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <div style={{ display: 'flex', width: 'fit-content', maxWidth: '100%', height: '100%' }}>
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
              display: screen === 'messages' ? 'flex' : 'block',
              flexDirection: 'column',
              overflowY: wide ? 'hidden' : 'auto',
              overflowX: 'hidden',
              paddingBottom: phone ? 58 : 0,
            }}
          >
            {screen === 'feed' && <FeedScreen />}
            {screen === 'explore' && <ExploreScreen />}
            {screen === 'notifications' && <NotificationsScreen />}
            {screen === 'saved' && <SavedScreen />}
            {screen === 'settings' && <SettingsScreen />}
            {screen === 'clubs' && <ClubsScreen />}
            {screen === 'gallery' && <GalleryScreen tileHeight={tileHeight} />}
            {screen === 'logs' && <LogsScreen />}
            {screen === 'files' && <FilesScreen />}
            {screen === 'profile' && <ProfileScreen />}
            {screen === 'post' && <PostScreen />}
            {screen === 'messages' && <MessagesScreen phone={phone} />}
            {screen === 'todo' && <TodoScreen />}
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
