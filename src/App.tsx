import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Lightbox } from '@/components/overlays/Lightbox';
import { PeopleSheet } from '@/components/overlays/PeopleSheet';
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
import { traceLogo } from '@/components/primitives/Logo';
import { NavRail, RAIL, RAIL_COMPACT } from '@/components/shell/NavRail';
import { PhoneTabBar, PhoneTopBar } from '@/components/shell/PhoneBars';
import { RightRail } from '@/components/shell/RightRail';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
import { Skeleton } from '@/components/shell/Skeleton';
import { isLocked } from '@/lib/derive';
import { useBackClose } from '@/lib/backstack';
import { CURVE, DUR, REDUCED_MOTION, play, setScroller, takeBack, usePresence } from '@/lib/motion';
import { Springs } from '@/lib/spring';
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

  /* ---------- moving between screens ----------
     The middle column is one scroller shared by every screen, so it used to
     carry its scroll position from one to the next: open a post from far down
     the feed and the post opened far down too, and coming back put you
     wherever that shorter page had clamped. Each place now keeps its own
     position. Going in starts at the top; coming back (the back button, or the
     browser's) returns to exactly where you were; the tabs each remember
     theirs, the way every feed app does.

     And screens arrive rather than swap: a step in slides from the right, a
     step back from the left, a change of tab settles up into place. */
  const scrollRef = useRef<HTMLDivElement>(null);
  const routeKey =
    screen === 'post'
      ? `post:${ui.openPost}`
      : screen === 'profile'
        ? `profile:${ui.profileKind}:${ui.profileOf}`
        : screen === 'feed'
          ? `feed:${ui.tab}`
          : screen;
  const positions = useRef(new Map<string, number>());
  const shownKey = useRef(routeKey);
  const wasBooting = useRef(ui.booting);

  useEffect(() => {
    const el = scrollRef.current;
    setScroller(el);
    if (!el) return;
    const remember = () => positions.current.set(shownKey.current, el.scrollTop);
    el.addEventListener('scroll', remember, { passive: true });
    return () => {
      el.removeEventListener('scroll', remember);
      setScroller(null);
    };
  }, []);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    const content = el?.firstElementChild;
    /* the skeleton giving way to the real thing: a crossfade, not a cut */
    if (wasBooting.current && !ui.booting) {
      wasBooting.current = false;
      shownKey.current = routeKey;
      play(content, [{ opacity: 0 }, { opacity: 1 }], 280);
      return;
    }
    wasBooting.current = ui.booting;
    const before = shownKey.current;
    if (before === routeKey || !el) return;
    shownKey.current = routeKey;
    /* a new screen arrives with its header showing */
    showHead.current();
    const deep = (k: string) => k.startsWith('post:') || k.startsWith('profile:');
    const back = takeBack() || (deep(before) && !deep(routeKey));
    const saved = positions.current.get(routeKey);
    /* the same scroller, reused: a step back, or a tab, gets its place back */
    el.scrollTop = saved !== undefined && (back || !deep(routeKey)) ? saved : 0;
    if (back) play(content, [{ opacity: 0, translate: '-28px 0' }, { opacity: 1, translate: '0 0' }], DUR);
    else if (deep(routeKey)) play(content, [{ opacity: 0, translate: '28px 0' }, { opacity: 1, translate: '0 0' }], DUR);
    else play(content, [{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }], 280);
  }, [routeKey, ui.booting]);

  const setup = usePresence(ui.setupOpen, 240);

  /* ---------- the phone's header ----------
     Threads' header, the part that matters: it leaves as you scroll down the
     list and comes back the moment you scroll up, by as much as you moved
     rather than on a timer, then tucks all the way in or out once you stop.
     To do that it sits over the scroller instead of above it (the scroller is
     padded by its height), and moves by transform only. */
  const phoneNow = vw < 720;
  const headRef = useRef<HTMLDivElement>(null);
  const [headH, setHeadH] = useState(0);
  const headHNow = useRef(0);
  headHNow.current = headH;
  const showHead = useRef<() => void>(() => undefined);
  const scrollsUnder = phoneNow && !(screen === 'messages' && !(locked && !ui.booting));
  const scrollsUnderNow = useRef(scrollsUnder);
  scrollsUnderNow.current = scrollsUnder;

  useLayoutEffect(() => {
    const el = headRef.current;
    if (!el || !phoneNow) return;
    const measure = () => setHeadH(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [phoneNow]);

  useEffect(() => {
    const sc = scrollRef.current;
    const head = headRef.current;
    if (!sc || !head || !phoneNow) return;
    let off = 0;
    let last = sc.scrollTop;
    let settle = 0;
    const put = (v: number, smooth: boolean) => {
      off = v;
      head.style.transition = smooth && !REDUCED_MOTION ? `transform .24s ${CURVE}` : 'none';
      head.style.transform = v ? `translate3d(0, ${-v}px, 0)` : '';
    };
    showHead.current = () => {
      last = sc.scrollTop;
      if (off) put(0, true);
    };
    const onScroll = () => {
      const top = sc.scrollTop;
      const d = top - last;
      last = top;
      const h = headHNow.current;
      if (!scrollsUnderNow.current || top <= 0 || !h) {
        if (off) put(0, true);
        return;
      }
      put(Math.min(h, Math.max(0, off + d)), false);
      window.clearTimeout(settle);
      /* stopped halfway: all the way one way or the other */
      settle = window.setTimeout(() => {
        if (off > 0 && off < h) put(off > h / 2 && sc.scrollTop > h ? h : 0, true);
      }, 140);
    };
    sc.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      sc.removeEventListener('scroll', onScroll);
      window.clearTimeout(settle);
      showHead.current = () => undefined;
    };
  }, [phoneNow]);

  /* ---------- pull to refresh ----------
     Pull the top of a list down and the whole screen comes with you, header
     and all, and the logo up there is rubbed out as far as you have pulled.
     Let go past the line and it holds open while the server is asked again,
     the logo writing and rubbing itself out on a loop; when the answer is in,
     the loop runs on to the end of a writing, and only once the logo is whole
     does it all slide shut. */
  const pullRef = useRef<HTMLDivElement>(null);
  const headLogo = useRef<SVGSVGElement | null>(null);
  const pullableNow = useRef(false);
  pullableNow.current = phoneNow && screen === 'feed' && !ui.booting;
  useEffect(() => {
    const sc = scrollRef.current;
    if (!sc || !phoneNow || REDUCED_MOTION) return;
    /* room to pull, and a spring with no give in it: critically damped, so it
       arrives and stops, never overshooting and wobbling back */
    const THRESH = 96;
    const HOLD = 84;
    const MAX = 250;
    const SETTLE = { response: 0.38, damping: 1 };
    /* one writing (or one rubbing out) of the whole word */
    const HALF = 1000;
    let y0: number | null = null;
    let pulling = false;
    let busy = false;

    /* The logo has its own clock, so it never jumps with the finger. `shown`
       is on traceLogo's scale: 0 nothing, 1 whole, 2 rubbed out again.
       Following, it eases after where the pull says it should be, which
       smooths out uneven touch events; spinning, it runs on at an even pace
       from wherever it was, 0 and 2 being the same empty page; landing, it
       keeps spinning until it next reaches whole, and stops there. */
    let shown = 1;
    let aim = 1;
    let mode: 'follow' | 'spin' | 'land' = 'follow';
    let landed: (() => void) | null = null;
    let frame = 0;
    let last = 0;
    const drive = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      let more = true;
      if (mode === 'follow') {
        shown += (aim - shown) * (1 - Math.exp(-dt / 70));
        if (Math.abs(aim - shown) < 0.002) {
          shown = aim;
          more = false;
        }
      } else {
        const next = shown + dt / HALF;
        if (mode === 'land' && shown < 1 && next >= 1) {
          shown = 1;
          more = false;
        } else shown = next >= 2 ? next - 2 : next;
      }
      traceLogo(headLogo.current, shown);
      if (more) {
        frame = requestAnimationFrame(drive);
        return;
      }
      frame = 0;
      const ok = landed;
      landed = null;
      ok?.();
    };
    const wake = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(drive);
    };

    const sp = new Springs({ p: 0 }, ({ p }) => {
      const wrap = pullRef.current;
      const head = headRef.current;
      /* the pull opens in two halves: one above the header, one between the
         header and the list — the header travels half as far as the list */
      if (wrap) wrap.style.transform = p > 0.5 ? `translate3d(0, ${p}px, 0)` : '';
      if (head) {
        head.style.transition = 'none';
        head.style.transform = p > 0.5 ? `translate3d(0, ${p / 2}px, 0)` : '';
      }
      /* pulling eats the logo away from the last stroke back; gone at the line,
         it is written back in by the refresh (or comes back if you let go short) */
      if (!busy) {
        aim = p > 0.5 ? 1 + Math.min(1, p / THRESH) : 1;
        if (aim !== shown) wake();
      }
    }, { p: 0.5 });

    const refresh = async () => {
      busy = true;
      sp.to({ p: HOLD }, SETTLE);
      mode = 'spin';
      wake();
      await actions.refresh().catch(() => undefined);
      /* finish the writing that is under way before anything closes */
      await new Promise<void>((ok) => {
        landed = ok;
        mode = 'land';
        wake();
      });
      mode = 'follow';
      aim = 1;
      sp.to({ p: 0 }, SETTLE, undefined, () => {
        busy = false;
      });
    };

    const start = (e: TouchEvent) => {
      /* the feed's, where the logo is */
      y0 = !busy && pullableNow.current && sc.scrollTop <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null;
      pulling = false;
    };
    const move = (e: TouchEvent) => {
      if (y0 === null) return;
      const dy = e.touches[0].clientY - y0;
      if (!pulling) {
        /* a scroll up the page, or a list that is not at its top, is not a pull */
        if (dy < 0 || sc.scrollTop > 0) {
          y0 = null;
          return;
        }
        if (dy < 6) return;
        pulling = true;
        sp.stop();
        showHead.current();
      }
      /* the page's own bounce would fight it */
      e.preventDefault();
      sp.set({ p: MAX * (1 - Math.exp(-Math.max(0, dy - 6) / 330)) });
    };
    const end = () => {
      y0 = null;
      if (!pulling) return;
      pulling = false;
      if (sp.v.p >= THRESH) void refresh();
      else sp.to({ p: 0 }, SETTLE);
    };
    sc.addEventListener('touchstart', start, { passive: true });
    sc.addEventListener('touchmove', move, { passive: false });
    sc.addEventListener('touchend', end, { passive: true });
    sc.addEventListener('touchcancel', end, { passive: true });
    return () => {
      sc.removeEventListener('touchstart', start);
      sc.removeEventListener('touchmove', move);
      sc.removeEventListener('touchend', end);
      sc.removeEventListener('touchcancel', end);
      cancelAnimationFrame(frame);
      sp.stop();
      traceLogo(headLogo.current, 1);
    };
  }, [phoneNow, actions]);
  useBackClose(ui.setupOpen, actions.closeSetup, 'setup');

  const phone = vw < 720;
  const inChat = phone && screen === 'messages' && !!ui.openThread;
  /* While booting, messages should lay out like messages — the skeleton draws
     both of its panes. `locked` is true during boot on every personal screen,
     because there is no meId yet, so the width rules ask this instead. */
  const blocked = locked && !ui.booting;
  /* messages earns the extra width for its two panes; a locked plate does not,
     so signed out it stays a normal 640 column with the full rail beside it */
  const wide = screen === 'messages' && !phone && !blocked;
  const compact = vw < 1180 || (screen === 'messages' && !blocked);
  const showRail = props.showRightRail !== false && vw >= 1060 && !phone && !wide;

  /* Messages takes exactly what the folded labels and the hidden right rail
     give up — RAIL - RAIL_COMPACT + RIGHT — so the three-column row is the
     same width either way. That is what keeps the rail from sliding sideways
     when it folds: it is not being re-centred, because there is nothing to
     re-centre. */
  const RIGHT = 340;
  const COLUMN = 640;
  const WIDE = RAIL - RAIL_COMPACT + COLUMN + RIGHT;
  /* The row was `fit-content`, which means its width came from whatever the
     columns happened to contain — 1224 one moment, something else the next —
     and since the row is centred, any change in it slid the rail sideways.
     Opening messages changed three columns at once, so the rail visibly
     shuffled rather than folding. The width is stated instead, and messages is
     handed exactly what the folded labels and the hidden right rail give up,
     so the two states come to the same number and nothing moves. */
  const rowWidth =
    (compact ? RAIL_COMPACT : RAIL) + (wide ? WIDE : COLUMN) + (showRail ? RIGHT : 0);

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
      {/* A stated width is what centres the three columns on a desktop. It used
          to be fit-content, which had two failure modes: the skeleton (two empty
          boxes and a stretched svg, no intrinsic width at all) collapsed the
          column to a strip until the posts arrived carrying text and the page
          lurched sideways; and any change to what the columns held moved the
          whole row, because a centred row moves when it resizes. A phone gets
          the full width it already has. */}
      <div
        style={{
          display: 'flex',
          width: phone ? '100%' : rowWidth,
          maxWidth: '100%',
          height: '100%',
        }}
      >
        {!phone && <NavRail compact={compact} gap={vw < 900 ? 18 : 30} />}

        <main
          style={{
            width: phone ? '100%' : wide ? WIDE : COLUMN,
            flex: phone ? '1 1 100%' : wide ? `1 1 ${WIDE}px` : `0 1 ${COLUMN}px`,
            maxWidth: phone || wide ? '100%' : COLUMN,
            minWidth: phone ? 0 : 430,
            borderRight: phone ? 'none' : `1px solid ${C.hairline}`,
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            position: 'relative',
          }}
        >
          {/* on a phone the headers float over the scroller, so they can slide
              away with a scroll; on a desktop they simply sit above it */}
          <div
            ref={headRef}
            style={
              phone
                ? { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 30, background: C.page, willChange: 'transform' }
                : undefined
            }
          >
            {/* the bar with you, the logo and the pen belongs to the feed alone;
                every other screen starts at its own title */}
            {phone && screen === 'feed' && <PhoneTopBar logoRef={(el) => (headLogo.current = el)} />}
            {/* inside a chat on a phone the chat's own header is the header */}
            {!(phone && screen === 'messages' && ui.openThread) && <ScreenHeader />}
          </div>


          <div
            ref={scrollRef}
            style={{
              flex: 1,
              minHeight: 0,
              overscrollBehavior: 'contain',
              /* messages manages its own panes; every other screen just scrolls */
              display: screen === 'messages' && !blocked ? 'flex' : 'block',
              flexDirection: 'column',
              overflowY: wide ? 'hidden' : 'auto',
              overflowX: 'hidden',
              paddingTop: phone ? headH : 0,
              /* the tab bar, and the home indicator under it on a phone that has one */
              paddingBottom: phone && !inChat ? 'calc(58px + env(safe-area-inset-bottom, 0px))' : 0,
            }}
          >
            <div
              ref={pullRef}
              style={
                screen === 'messages' && !blocked
                  ? { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }
                  : undefined
              }
            >
            {/* booting wins over locked: until the session resolves everybody
                looks signed out, and a plate saying "sign in to see your
                messages" is the wrong answer to "we are still asking" */}
            {ui.booting ? (
              <Skeleton screen={screen} />
            ) : locked ? (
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
          </div>
        </main>

        {showRail && <RightRail />}
      </div>

      <ShareSheet />
      <PeopleSheet />
      <Lightbox />
      <Toast />
      {setup.mounted && <SetupScreen leaving={setup.leaving} />}
      {/* a chat on a phone is the whole screen: no tab bar under the box you type in */}
      {phone && !inChat && <PhoneTabBar />}
    </div>
  );
}
