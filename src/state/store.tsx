import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  EMPTY_DATA,
  LOCAL_ME,
  type Club,
  type Comment,
  type Data,
  type FeedTab,
  type ID,
  type Invite,
  type JoinRequest,
  type MediaRef,
  type Message,
  type MessageMedia,
  type Notice,
  type Person,
  type Post,
  type PostItem,
  type ProfileTab,
  type Screen,
  type Session,
  type Thread,
  type Todo,
} from '@/data/types';
import { backend, type ImportSummary, type SignUpInput } from '@/lib/backend';
import { deleteFile, putFile } from '@/lib/files';
import { handleFor, handleForClub, handleOf, joinedStamp, uid } from '@/lib/format';
import { markArrived, noteBack, scrollToTop } from '@/lib/motion';
import { pathOf, routeOf } from '@/lib/route';

export interface FrankerProps {
  showRightRail?: boolean;
  defaultTab?: FeedTab;
  showEngagementCounts?: boolean;
  defaultScreen?: Exclude<Screen, 'post' | 'profile'>;
}

/** everything that is on screen right now but does not deserve to outlive a reload */
export interface UiState {
  screen: Screen;
  backTo: Screen;
  profileOf: ID;
  profileKind: 'person' | 'club';
  profileTab: ProfileTab;
  tab: FeedTab;

  /** the server has not answered yet — the feed scribbles itself in */
  booting: boolean;

  /* the composer's text is deliberately NOT here: it lives in the Composer,
     because a keystroke in the shared ui re-renders every post on screen */
  contributors: ID[];
  attachments: PostItem[];
  /** a post was just accepted: the composer empties itself on this, in the same frame */
  posting: boolean;
  clubMenu: boolean;
  contribMenu: boolean;
  moreMenu: boolean;
  sketchOpen: boolean;

  openPost: ID | null;
  postMenu: ID | null;
  openContribs: ID | null;
  replyDraft: string;

  /** the comment the reply box is answering, when it is answering one */
  replyTo: ID | null;
  /** the comment whose own menu is open */
  commentMenu: ID | null;
  /** the "speaking as" menu beside the reply box */
  hatMenu: boolean;
  /**
   * The club you are speaking as, or null for yourself. One setting for the
   * whole session rather than a choice per action: you are in a club's page
   * writing as the club, and switching back should be one decision, not one
   * per reply.
   */
  actingAs: ID | null;

  openThread: ID | null;
  msgDraft: string;
  msgAttachOpen: boolean;
  msgStaged: MessageMedia[];
  newChatOpen: boolean;

  lightbox: number | null;
  lbList: MediaRef[];

  shareOf: ID | null;
  /** when the thing being shared is a comment on that post rather than the post */
  shareComment: ID | null;
  sentTo: Record<ID, boolean>;

  /** the followers / following list, over whichever profile opened it */
  peopleOf: ID | null;
  peopleKind: 'followers' | 'following';

  toast: string;
  query: string;
  todoDraft: string;
  todoClub: ID | null;

  /** the account sheet — opened by a screen that needs a name, or an action that does */
  setupOpen: boolean;
  /**
   * What the sheet is standing in the way of. The sheet no longer paints it —
   * it is the form and nothing else now — but the queue still records it, so
   * it stays the one place to look when asking why the sheet opened.
   */
  setupReason: string;
}

const initialUi: UiState = {
  screen: 'feed',
  backTo: 'feed',
  profileOf: '',
  profileKind: 'person',
  profileTab: 'posts',
  tab: 'for you',
  booting: backend.mode === 'server',

  contributors: [],
  attachments: [],
  posting: false,
  clubMenu: false,
  contribMenu: false,
  moreMenu: false,
  sketchOpen: false,
  openPost: null,
  postMenu: null,
  openContribs: null,
  replyDraft: '',
  replyTo: null,
  commentMenu: null,
  hatMenu: false,
  actingAs: null,
  openThread: null,
  msgDraft: '',
  msgAttachOpen: false,
  msgStaged: [],
  newChatOpen: false,
  lightbox: null,
  lbList: [],
  shareOf: null,
  shareComment: null,
  sentTo: {},
  peopleOf: null,
  peopleKind: 'followers',
  toast: '',
  query: '',
  todoDraft: '',
  todoClub: null,
  setupOpen: false,
  setupReason: '',
};

/* ---------- selectors ---------- */

export function personById(data: Data, id: ID | undefined): Person | undefined {
  return data.people.find((p) => p.id === id);
}

export function clubById(data: Data, id: ID | undefined): Club | undefined {
  return data.clubs.find((c) => c.id === id);
}

export function me(data: Data): Person | undefined {
  return data.meId ? personById(data, data.meId) : undefined;
}

export function isMe(data: Data, id: ID | undefined): boolean {
  return !!data.meId && id === data.meId;
}

/** a person or a club, whichever the id belongs to */
export function nameOf(data: Data, id: ID | undefined): string {
  return personById(data, id)?.name || clubById(data, id)?.name || '';
}

export function avatarOf(data: Data, id: ID | undefined): ID | undefined {
  return personById(data, id)?.avatarId || clubById(data, id)?.avatarId;
}

export function isFollowing(data: Data, id: ID): boolean {
  return data.follows.includes(id);
}

export function followedClubs(data: Data): Club[] {
  return data.clubs.filter((c) => data.follows.includes(c.id));
}

/**
 * Who follows this person or club, and who they follow back.
 *
 * Both read the same list of edges — the server keeps people-follows and
 * club-follows in two tables and they are the same idea, so they arrive here
 * as one. A club can be followed and cannot follow, which falls out of the
 * data rather than needing a rule.
 */
export function followersOf(data: Data, id: ID): Person[] {
  const ids = data.followEdges.filter((f) => f.followeeId === id).map((f) => f.followerId);
  return [...new Set(ids)]
    .map((who) => personById(data, who))
    .filter((p): p is Person => !!p);
}

/** everyone and every club this person follows */
export function followingOf(data: Data, id: ID): { people: Person[]; clubs: Club[] } {
  const ids = [...new Set(data.followEdges.filter((f) => f.followerId === id).map((f) => f.followeeId))];
  return {
    people: ids.map((x) => personById(data, x)).filter((p): p is Person => !!p),
    clubs: ids.map((x) => clubById(data, x)).filter((c): c is Club => !!c),
  };
}

export function followingCount(data: Data, id: ID): number {
  const { people, clubs } = followingOf(data, id);
  return people.length + clubs.length;
}

/** every item of the given kinds, newest post first */
export function flat(posts: Post[], kinds: PostItem['kind'][]) {
  const out: { post: Post; it: PostItem }[] = [];
  posts.forEach((p) => p.items.forEach((it) => kinds.includes(it.kind) && out.push({ post: p, it })));
  return out;
}

/** every photo and clip in the school, newest first — the gallery reel */
export function mediaList(data: Data): MediaRef[] {
  return flat(data.posts, ['photo', 'video']).map((x) => ({
    itemId: x.it.id,
    postId: x.post.id,
    clubId: x.post.clubId,
    kind: x.it.kind as 'photo' | 'video',
    fileId: x.it.fileId,
    caption: x.it.caption || '',
  }));
}

/** the posts a name is attached to — everything the club posted, or everyone's work */
export function postsOf(data: Data, id: ID, isClub: boolean): Post[] {
  return isClub
    ? data.posts.filter((p) => p.clubId === id)
    : data.posts.filter((p) => p.personIds.includes(id));
}

/** the posts you bookmarked, in the order you saved them */
export function savedPosts(data: Data): Post[] {
  return data.saved.map((id) => data.posts.find((p) => p.id === id)).filter((p): p is Post => !!p);
}

/** notices newer than the last time you looked */
export function unseenNotices(data: Data): Notice[] {
  return data.notices.filter((n) => n.createdAt > data.noticesSeenAt);
}

/** the club or person a thread is about; a group is about nobody in particular */
export function threadTitleId(t: Thread): ID {
  return (t.kind === 'room' ? t.clubId : t.personId) || '';
}

/** everyone in a thread except you */
export function threadOthers(data: Data, t: Thread): Person[] {
  return t.memberIds
    .filter((id) => id !== data.meId)
    .map((id) => personById(data, id))
    .filter((p): p is Person => !!p);
}

/**
 * What a thread is called. A room is the club, a dm is the person, and a
 * group is whatever it was named — or, if it was never named, the people in
 * it, which is what everyone calls an unnamed group anyway.
 */
export function threadName(data: Data, t: Thread): string {
  if (t.kind === 'room') return clubById(data, t.clubId)?.name || 'a club';
  if (t.kind === 'dm') return personById(data, t.personId)?.name || 'someone';
  if (t.title) return t.title;
  const names = threadOthers(data, t).map((p) => p.name.split(' ')[0]);
  if (!names.length) return 'group';
  if (names.length <= 3) return names.join(', ');
  return `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`;
}

export function isUnread(data: Data, t: Thread): boolean {
  const last = t.msgs[t.msgs.length - 1];
  return !!last && last.personId !== data.meId && last.createdAt > t.readAt;
}

/** members of a club, minus you */
export function clubMembers(data: Data, clubId: ID | null): Person[] {
  const club = clubById(data, clubId || undefined);
  if (!club) return [];
  return club.memberIds
    .filter((id) => id !== data.meId)
    .map((id) => personById(data, id))
    .filter((p): p is Person => !!p);
}

/* ---------- actions ---------- */

export interface FrankerActions {
  setUi: (patch: Partial<UiState>) => void;
  updateUi: (fn: (ui: UiState) => Partial<UiState>) => void;

  go: (screen: Screen) => void;
  goPost: () => void;
  goBack: () => void;
  /** ask the server for everything again — what a pull on the feed does */
  refresh: () => Promise<void>;
  openProfile: (id: ID, asClub?: boolean) => void;
  /** your own page — or the sheet, when there is no you yet */
  openMe: () => void;
  openPost: (id: ID) => void;
  /** the instagram move: tap a count, get the list behind it */
  openPeople: (id: ID, kind: 'followers' | 'following') => void;
  closePeople: () => void;
  flash: (msg: string) => void;
  toggleFollow: (id: ID) => void;

  setPostTo: (id: ID) => void;
  saveProfile: (patch: Partial<Person>) => void;
  createClub: (input: { name: string; where: string; avatarId?: ID; handle?: string }) => Club;
  updateClub: (id: ID, patch: Partial<Club>) => void;
  deleteClub: (id: ID) => void;
  /** local only: a name written on the roster of a club on this device */
  addMember: (clubId: ID, who: { name: string } | { personId: ID }) => Person | undefined;
  removeMember: (clubId: ID, personId: ID) => void;
  /** an admin's to give — see isAdminOf in lib/derive */
  setClubAdmin: (clubId: ID, personId: ID, on: boolean) => void;

  /* The three ways into a club, and the two ways to answer one. Nothing here
     writes a roster directly — that is the point. */
  inviteToClub: (clubId: ID, who: { personId: ID } | { email: string }) => void;
  answerInvite: (inviteId: ID, accept: boolean) => void;
  revokeInvite: (inviteId: ID) => void;
  requestToJoin: (clubId: ID, note?: string) => void;
  answerRequest: (requestId: ID, approve: boolean) => void;

  addAttachment: (item: PostItem) => void;
  updateAttachment: (id: ID, patch: Partial<PostItem>) => void;
  removeAttachment: (id: ID) => void;
  toggleContributor: (id: ID) => void;
  publish: (text: string) => void;

  toggleLike: (postId: ID) => void;
  toggleBoost: (postId: ID) => void;
  toggleSave: (postId: ID) => void;
  deletePost: (postId: ID) => void;
  togglePostMenu: (postId: ID) => void;
  toggleContributorsPanel: (postId: ID) => void;
  sendReply: (postId: ID) => void;
  toggleCommentLike: (postId: ID, commentId: ID) => void;
  toggleCommentBoost: (postId: ID, commentId: ID) => void;
  deleteComment: (postId: ID, commentId: ID) => void;
  replyToComment: (commentId: ID | null) => void;
  toggleCommentMenu: (commentId: ID) => void;
  /** speak as a club you are in, or as yourself again */
  setActingAs: (clubId: ID | null) => void;
  vote: (postId: ID, itemId: ID, optionId: ID) => void;

  openLightbox: (list: MediaRef[], at: number) => void;
  closeLightbox: () => void;
  stepLightbox: (delta: number, len: number) => void;

  openShare: (postId: ID, commentId?: ID) => void;
  closeShare: () => void;
  shareTo: (threadId: ID, postId: ID) => void;

  openThread: (id: ID) => void;
  closeThread: () => void;
  threadWith: (personId: ID) => void;
  threadForClub: (clubId: ID) => void;
  threadWithPeople: (personIds: ID[], title: string) => void;
  renameThread: (threadId: ID, title: string) => void;

  /** run something that needs a profile, asking for one first if there isn't one */
  requireMe: (reason: string, run: () => void) => void;
  /** dismiss the setup sheet and drop whatever it was standing in the way of */
  closeSetup: () => void;
  /** make the profile — on this device, or as an account on the server */
  signUp: (input: SignUpInput & { avatar?: Blob }) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  setUsername: (username: string) => Promise<void>;
  changePassword: (password: string) => Promise<void>;

  sendMsg: () => void;
  stageMsg: (media: MessageMedia) => void;
  unstageMsg: (fileId: ID) => void;
  toggleMsgAttach: () => void;

  addTodo: () => void;
  toggleTodo: (id: ID) => void;
  removeTodo: (id: ID) => void;

  addSession: (input: { clubId: ID; when: string; what: string; note: string }) => void;
  removeSession: (id: ID) => void;

  markNoticesSeen: () => void;

  exportEverything: () => void;
  resetEverything: () => void;
  importFromDevice: () => Promise<ImportSummary>;
}

interface Ctx {
  data: Data;
  ui: UiState;
  props: Required<FrankerProps>;
  actions: FrankerActions;
  composerRef: RefObject<HTMLTextAreaElement | null>;
  replyRef: RefObject<HTMLInputElement | null>;
  vw: number;
  /** 'local' keeps everything on this device, 'server' talks to api.franker.club */
  mode: 'local' | 'server';
}

const FrankerContext = createContext<Ctx | null>(null);

export function useFranker(): Ctx {
  const ctx = useContext(FrankerContext);
  if (!ctx) throw new Error('useFranker must be used inside <FrankerProvider>');
  return ctx;
}

/** the width the layout reacts to — the page, measured live */
function useViewportWidth(): number {
  const [vw, setVw] = useState(() =>
    typeof window === 'undefined' ? 1440 : document.documentElement.clientWidth || window.innerWidth,
  );
  useEffect(() => {
    const measure = () => setVw(document.documentElement.clientWidth || window.innerWidth);
    window.addEventListener('resize', measure);
    measure();
    return () => window.removeEventListener('resize', measure);
  }, []);
  return vw;
}

export function FrankerProvider({
  children,
  showRightRail = true,
  defaultTab = 'for you',
  showEngagementCounts = true,
  defaultScreen = 'feed',
}: FrankerProps & { children: ReactNode }) {
  const [data, setData] = useState<Data>(EMPTY_DATA);
  const [ui, setUi_] = useState<UiState>(() => ({ ...initialUi, tab: defaultTab, screen: defaultScreen }));

  const dataRef = useRef(data);
  /* true once the first path has been read, so the writer never pushes before it */
  const routedRef = useRef(false);
  dataRef.current = data;
  const uiRef = useRef(ui);
  uiRef.current = ui;
  /** true once the backend has answered, so the first render's empty state is not saved over real data */
  const bootedRef = useRef(false);

  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const replyRef = useRef<HTMLInputElement | null>(null);
  /** the write that was interrupted by the setup sheet, waiting for a profile */
  const pendingRef = useRef<(() => void) | null>(null);
  /** posts written here that the server has not confirmed yet. a push from
      the server in that window would not have them, and dropping one for a
      moment would play its entrance a second time when it came back. */
  const inFlightRef = useRef<Set<ID>>(new Set());
  const vw = useViewportWidth();

  const timers = useRef<{ toast?: number; post?: number; save?: number }>({});

  /* boot: local answers straight away from localStorage; the server takes a moment */
  useEffect(() => {
    let live = true;
    backend
      .boot()
      .then((d) => {
        if (!live) return;
        bootedRef.current = true;
        setData(d);
        setUi_((s) => ({ ...s, booting: false }));
      })
      .catch(() => {
        if (!live) return;
        bootedRef.current = true;
        setUi_((s) => ({ ...s, booting: false, toast: "couldn't reach the server" }));
      });
    /* the server pushes fresh data after sign-in, sign-out and anyone's change */
    const off = backend.onData((d) => {
      if (!live) return;
      bootedRef.current = true;
      setData((prev) => {
        /* what somebody else just did, so it can arrive rather than appear.
           only a handful: a push that brings a whole page of new rows is a
           reload, and a reload does not animate row by row */
        if (prev.posts.length || prev.threads.length) {
          const known = new Set<ID>();
          for (const p of prev.posts) {
            known.add(p.id);
            for (const k of p.comments) known.add(k.id);
          }
          for (const t of prev.threads) for (const m of t.msgs) known.add(m.id);
          const fresh: ID[] = [];
          for (const p of d.posts) {
            if (!known.has(p.id)) fresh.push(p.id);
            for (const k of p.comments) if (!known.has(k.id)) fresh.push(k.id);
          }
          for (const t of d.threads) for (const m of t.msgs) if (!known.has(m.id)) fresh.push(m.id);
          if (fresh.length <= 4) markArrived(fresh);
        }
        const mine = prev.posts.filter(
          (p) => inFlightRef.current.has(p.id) && !d.posts.some((x) => x.id === p.id),
        );
        return { ...d, posts: [...mine, ...d.posts] };
      });
      setUi_((s) => ({ ...s, booting: false }));
    });
    return () => {
      live = false;
      off();
    };
  }, []);

  /* ---------- the url is the screen ----------
     Reloading, bookmarking or sharing a link should land where you were, not
     on the feed. One effect writes the path when the screen moves, one reads
     it on arrival and on back/forward. Neither can drive the other into a
     loop: the write compares against the path already showing, and the read
     only ever runs from a popstate or the first paint. */

  /* Arrival.
     `/@mira` and `/club/<id>` can only be resolved once there are people and
     clubs to look in, so this waits for data rather than for `booting` — in
     local mode booting is false from the first render, and resolving then
     threw every profile link back to the feed. It retries on each new Data
     until either the path resolves or the backend has answered and it is
     simply not a path we own. */
  useEffect(() => {
    if (routedRef.current) return;
    const next = routeOf(location.pathname, data);
    if (next) {
      routedRef.current = true;
      setUi_((s) => ({ ...s, ...next }));
      return;
    }
    if (!bootedRef.current) return; // nothing loaded yet — try again with the next Data
    routedRef.current = true;
    /* replaced, not pushed: back should leave the app, not bounce between the
       path somebody arrived on and the feed it fell back to */
    if (location.pathname !== '/') history.replaceState(null, '', '/');
  }, [data]);

  /* the back and forward buttons */
  useEffect(() => {
    const onPop = () => {
      noteBack();
      const next = routeOf(location.pathname, dataRef.current);
      setUi_((s) => ({ ...s, ...(next || { screen: 'feed' as const }) }));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  /* departure */
  useEffect(() => {
    if (ui.booting || !routedRef.current) return;
    const want = pathOf(ui, data);
    /* marked as franker's own, so a back button in the app can go back
       through the history instead of past it (goBack) */
    if (want !== location.pathname) history.pushState({ fr: 1 }, '', want);
  }, [ui.screen, ui.openPost, ui.profileOf, ui.profileKind, ui.booting, data]);

  /* every change is written back, coalesced so typing doesn't hammer localStorage */
  useEffect(() => {
    if (!bootedRef.current) return;
    window.clearTimeout(timers.current.save);
    timers.current.save = window.setTimeout(() => backend.persist(data), 250);
  }, [data]);

  useEffect(() => {
    const owned = timers.current;
    return () => {
      window.clearTimeout(owned.toast);
      window.clearTimeout(owned.post);
      window.clearTimeout(owned.save);
    };
  }, []);

  const actions = useMemo<FrankerActions>(() => {
    const setUi = (patch: Partial<UiState>) => setUi_((s) => ({ ...s, ...patch }));
    const updateUi = (fn: (s: UiState) => Partial<UiState>) => setUi_((s) => ({ ...s, ...fn(s) }));
    const patchData = (fn: (d: Data) => Partial<Data>) => setData((d) => ({ ...d, ...fn(d) }));

    const mutatePost = (id: ID, fn: (p: Post) => Post) =>
      patchData((d) => ({ posts: d.posts.map((p) => (p.id === id ? fn({ ...p }) : p)) }));

    const flash = (msg: string) => {
      window.clearTimeout(timers.current.toast);
      setUi({ toast: msg });
      timers.current.toast = window.setTimeout(() => setUi({ toast: '' }), 2100);
    };

    /**
     * The screen changes first and the server hears about it after. If the
     * server says no — a policy, a lost connection — the screen says so and
     * reads the truth back rather than keeping a change that never happened.
     */
    const remote = (p: Promise<unknown>) =>
      p.catch((err: unknown) => {
        console.warn(err);
        flash(backend.mode === 'server' ? "that didn't save — reading back what the server has" : 'that failed');
        backend.refresh().catch(() => undefined);
      });

    const meNow = (): ID | null => dataRef.current.meId;

    const openProfile = (id: ID, asClub = false) =>
      updateUi((s) => ({
        screen: 'profile',
        profileOf: id,
        profileKind: asClub ? 'club' : 'person',
        profileTab: 'posts',
        backTo: s.screen === 'profile' ? s.backTo : s.screen,
        openContribs: null,
      }));

    const openPost = (id: ID) =>
      updateUi((s) => ({
        screen: 'post',
        openPost: id,
        backTo: s.screen === 'post' ? s.backTo : s.screen,
        openContribs: null,
        postMenu: null,
        replyDraft: '',
      }));

    const openThread = (id: ID) => {
      const at = Date.now();
      setUi({ openThread: id, msgDraft: '', msgAttachOpen: false, msgStaged: [], newChatOpen: false });
      const thread = dataRef.current.threads.find((t) => t.id === id);
      patchData((d) => ({
        threads: d.threads.map((t) => (t.id === id ? { ...t, readAt: at } : t)),
      }));
      if (thread && isUnread(dataRef.current, thread)) remote(backend.write.markRead(id, at));
    };

/**
     * Open a thread, making it if it is not there.
     *
     * The id comes back from the server rather than being decided here: a
     * club room and a dm are unique, and the one that already exists may be
     * one this account cannot see yet. Guessing locally is what produced
     * fifteen invisible threads and a club room nobody could ever open.
     */
    const ensureThread = async (kind: 'dm' | 'room', subjectId: ID): Promise<ID> => {
      const d = dataRef.current;
      const existing = d.threads.find((t) =>
        kind === 'dm' ? t.personId === subjectId : t.clubId === subjectId,
      );
      if (existing) return existing.id;
      /* a room is for everyone in the club; a dm is the two of you */
      const others = kind === 'dm' ? [subjectId] : clubById(d, subjectId)?.memberIds || [];
      const thread: Thread = {
        id: uid(),
        kind,
        personId: kind === 'dm' ? subjectId : undefined,
        clubId: kind === 'room' ? subjectId : undefined,
        memberIds: [...new Set([d.meId || '', ...others].filter(Boolean))],
        msgs: [],
        readAt: Date.now(),
      };
      const id = await backend.write.createThread(thread, others);
      patchData((prev) =>
        prev.threads.some((t) => t.id === id)
          ? {}
          : { threads: [{ ...thread, id }, ...prev.threads] },
      );
      return id;
    };

    /**
     * Anything that writes needs to know who you are. Rather than walling off
     * the whole app at boot, the call queues itself, the account sheet opens,
     * and the queued call runs itself once the profile exists (see the effect
     * below the memo).
     */
    const gate = (reason: string, run: () => void) => {
      if (meNow()) {
        run();
        return;
      }
      pendingRef.current = run;
      setUi({ setupOpen: true, setupReason: reason });
    };

    /** the club you are speaking as, if you are still in it */
    const actingAsClub = (): ID | undefined => {
      const want = uiRef.current.actingAs;
      if (!want) return undefined;
      return clubById(dataRef.current, want)?.memberIds.includes(dataRef.current.meId || '')
        ? want
        : undefined;
    };

    const base: FrankerActions = {
      setUi,
      updateUi,

      go: (screen) => {
        /* the tab you are already on: back to the top of it, the way every
           feed app answers a second tap */
        if (uiRef.current.screen === screen) scrollToTop();
        setUi({ screen, openContribs: null, newChatOpen: false });
      },
      goPost: () => {
        setUi({ screen: 'feed' });
        window.setTimeout(() => composerRef.current?.focus(), 60);
      },
      goBack: () => {
        /* The screen before this one is in the history when franker put it
           there: go back through it, so the arrow in the header and the
           phone's own back button are the same move, with the same slide and
           the same scroll position waiting. Arriving on a link, there is no
           such screen, and the arrow goes where the page would lead. */
        const state = history.state as { fr?: number } | null;
        if (state?.fr) {
          history.back();
          return;
        }
        noteBack();
        updateUi((s) => ({ screen: s.backTo || 'feed' }));
      },
      openProfile,
      refresh: () => backend.refresh(),
      openMe: () => {
        const id = meNow();
        if (id) openProfile(id);
        else setUi({ setupOpen: true, setupReason: '' });
      },
      openPost,
      openPeople: (id, kind) => setUi({ peopleOf: id, peopleKind: kind }),
      closePeople: () => setUi({ peopleOf: null }),
      flash,
      toggleFollow: (id) => {
        const d = dataRef.current;
        const on = !d.follows.includes(id);
        const isClub = d.clubs.some((c) => c.id === id);
        patchData((prev) => ({
          follows: on ? [...prev.follows, id] : prev.follows.filter((f) => f !== id),
        }));
        remote(backend.write.setFollow(id, isClub, on));
      },

      setPostTo: (id) => {
        patchData(() => ({ postTo: id }));
        setUi({ clubMenu: false, contributors: [] });
      },

      saveProfile: (patch) => {
        /* closing here rather than in the sheet keeps the queued write alive —
           closeSetup() drops it, this does not */
        setUi({ setupOpen: false, setupReason: '' });
        const d = dataRef.current;
        const id = d.meId || LOCAL_ME;
        const existing = personById(d, id);
        const now = Date.now();
        const next: Person = {
          id,
          name: patch.name ?? existing?.name ?? '',
          handle: patch.handle ?? existing?.handle ?? handleFor(patch.name || 'you'),
          role: patch.role ?? existing?.role ?? '',
          room: patch.room ?? existing?.room ?? '',
          joined: existing?.joined ?? joinedStamp(now),
          bio: patch.bio ?? existing?.bio ?? '',
          avatarId: 'avatarId' in patch ? patch.avatarId : existing?.avatarId,
          bannerId: 'bannerId' in patch ? patch.bannerId : existing?.bannerId,
          banner: 'banner' in patch ? patch.banner : existing?.banner,
        };
        patchData((prev) => ({
          meId: id,
          people: existing ? prev.people.map((p) => (p.id === id ? next : p)) : [next, ...prev.people],
        }));
        if (existing) remote(backend.write.saveProfile(next, patch));
      },

      createClub: ({ name, where, avatarId, handle }) => {
        const owner = meNow() || LOCAL_ME;
        const club: Club = {
          id: uid(),
          name,
          /* a club with no tag cannot be talked about, so one is guessed from
             the name rather than left empty and never filled in */
          handle: `@${(handle || handleForClub(name)).replace(/^@/, '')}`,
          where,
          avatarId,
          memberIds: [owner],
          /* whoever makes a club administers it — 0012 says the same on the server */
          adminIds: [owner],
          createdAt: Date.now(),
          createdBy: owner,
        };
        patchData((d) => ({
          clubs: [...d.clubs, club],
          follows: [...d.follows, club.id],
          postTo: d.postTo || club.id,
        }));
        remote(backend.write.createClub(club));
        return club;
      },
      updateClub: (id, patch) => {
        patchData((d) => ({ clubs: d.clubs.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
        remote(backend.write.updateClub(id, patch));
      },
      deleteClub: (id) => {
        patchData((d) => ({
          clubs: d.clubs.filter((c) => c.id !== id),
          posts: d.posts.filter((p) => p.clubId !== id),
          todos: d.todos.filter((t) => t.clubId !== id),
          sessions: d.sessions.filter((s) => s.clubId !== id),
          threads: d.threads.filter((t) => t.clubId !== id),
          follows: d.follows.filter((f) => f !== id),
          postTo: d.postTo === id ? d.clubs.filter((c) => c.id !== id)[0]?.id || null : d.postTo,
        }));
        setUi({ screen: 'clubs' });
        flash('club removed');
        remote(backend.write.deleteClub(id));
      },
      addMember: (clubId, who) => {
        const d = dataRef.current;
        let person: Person | undefined;
        let fresh = false;
        if ('personId' in who) {
          person = personById(d, who.personId);
        } else {
          person = {
            id: uid(),
            name: who.name,
            handle: handleFor(who.name),
            role: '',
            room: '',
            joined: joinedStamp(Date.now()),
            bio: '',
          };
          fresh = true;
        }
        if (!person) return undefined;
        const p = person;
        const room = d.threads.find((t) => t.kind === 'room' && t.clubId === clubId)?.id || null;
        patchData((prev) => ({
          people: fresh ? [...prev.people, p] : prev.people,
          clubs: prev.clubs.map((c) =>
            c.id === clubId && !c.memberIds.includes(p.id) ? { ...c, memberIds: [...c.memberIds, p.id] } : c,
          ),
        }));
        remote(backend.write.addMember(clubId, p, room));
        return p;
      },
      removeMember: (clubId, personId) => {
        patchData((d) => ({
          clubs: d.clubs.map((c) =>
            c.id === clubId
              ? {
                  ...c,
                  memberIds: c.memberIds.filter((m) => m !== personId),
                  adminIds: c.adminIds.filter((m) => m !== personId),
                }
              : c,
          ),
        }));
        remote(backend.write.removeMember(clubId, personId));
      },
      setClubAdmin: (clubId, personId, on) => {
        patchData((d) => ({
          clubs: d.clubs.map((c) =>
            c.id === clubId
              ? {
                  ...c,
                  adminIds: on
                    ? [...new Set([...c.adminIds, personId])]
                    : c.adminIds.filter((m) => m !== personId),
                }
              : c,
          ),
        }));
        remote(backend.write.setClubAdmin(clubId, personId, on));
      },

      inviteToClub: (clubId, who) => {
        const me = meNow();
        if (!me) return;
        const invite: Invite = {
          id: uid(),
          clubId,
          personId: 'personId' in who ? who.personId : undefined,
          email: 'email' in who ? who.email.trim().toLowerCase() : undefined,
          invitedBy: me,
          state: 'pending',
          createdAt: Date.now(),
        };
        patchData((d) => ({ invites: [invite, ...d.invites] }));
        flash(invite.email ? `invited ${invite.email}` : 'invitation sent');
        remote(backend.write.inviteToClub(invite));
      },

      answerInvite: (inviteId, accept) => {
        const d = dataRef.current;
        const invite = d.invites.find((i) => i.id === inviteId);
        const me = d.meId;
        if (!invite || !me) return;
        const room = d.threads.find((t) => t.kind === 'room' && t.clubId === invite.clubId)?.id || null;
        patchData((prev) => ({
          invites: prev.invites.map((i) =>
            i.id === inviteId ? { ...i, state: accept ? 'accepted' : 'declined' } : i,
          ),
          clubs: accept
            ? prev.clubs.map((c) =>
                c.id === invite.clubId && !c.memberIds.includes(me)
                  ? { ...c, memberIds: [...c.memberIds, me] }
                  : c,
              )
            : prev.clubs,
          /* Joining a club is the one moment where following it is obviously
             what you meant. Leaving does not unfollow — that is a separate thing. */
          follows:
            accept && !prev.follows.includes(invite.clubId)
              ? [...prev.follows, invite.clubId]
              : prev.follows,
          postTo: accept ? prev.postTo || invite.clubId : prev.postTo,
        }));
        const club = clubById(d, invite.clubId);
        flash(accept ? `you're in ${club?.name || 'the club'}` : 'invitation declined');
        remote(backend.write.answerInvite(inviteId, accept, room));
      },

      revokeInvite: (inviteId) => {
        patchData((d) => ({
          invites: d.invites.map((i) => (i.id === inviteId ? { ...i, state: 'revoked' } : i)),
        }));
        remote(backend.write.revokeInvite(inviteId));
      },

      requestToJoin: (clubId, note = '') => {
        const me = meNow();
        if (!me) return;
        const request: JoinRequest = {
          id: uid(),
          clubId,
          personId: me,
          note: note.trim(),
          state: 'pending',
          createdAt: Date.now(),
        };
        patchData((d) => ({ joinRequests: [request, ...d.joinRequests] }));
        flash('asked to join');
        remote(backend.write.requestToJoin(request));
      },

      answerRequest: (requestId, approve) => {
        const d = dataRef.current;
        const request = d.joinRequests.find((r) => r.id === requestId);
        if (!request) return;
        const room = d.threads.find((t) => t.kind === 'room' && t.clubId === request.clubId)?.id || null;
        /* The same server function covers both, because both end a pending
           request — but taking your own back is not being turned down, and the
           screen should not say it was. */
        const mine = request.personId === d.meId;
        patchData((prev) => ({
          joinRequests: prev.joinRequests.map((r) =>
            r.id === requestId
              ? { ...r, state: approve ? 'approved' : mine ? 'withdrawn' : 'declined' }
              : r,
          ),
          clubs: approve
            ? prev.clubs.map((c) =>
                c.id === request.clubId && !c.memberIds.includes(request.personId)
                  ? { ...c, memberIds: [...c.memberIds, request.personId] }
                  : c,
              )
            : prev.clubs,
        }));
        const who = personById(d, request.personId);
        flash(approve ? `${who?.name || 'they'} joined` : mine ? 'request taken back' : 'request declined');
        remote(backend.write.answerRequest(request, approve, room));
      },

      addAttachment: (item) => {
        updateUi((s) => ({ attachments: [...s.attachments, item], moreMenu: false, sketchOpen: false }));
        composerRef.current?.focus();
      },
      updateAttachment: (id, patch) =>
        updateUi((s) => ({
          attachments: s.attachments.map((a) => (a.id === id ? { ...a, ...patch } : a)),
        })),
      removeAttachment: (id) =>
        updateUi((s) => {
          const gone = s.attachments.find((a) => a.id === id);
          if (gone?.fileId) deleteFile(gone.fileId).catch(() => undefined);
          return { attachments: s.attachments.filter((a) => a.id !== id) };
        }),
      toggleContributor: (id) =>
        updateUi((s) => ({
          contributors: s.contributors.includes(id)
            ? s.contributors.filter((x) => x !== id)
            : [...s.contributors, id],
        })),

      publish: (raw: string) => {
        const s = uiRef.current;
        const d = dataRef.current;
        const text = raw.trim();
        const clubId = d.postTo;
        const who = meNow();
        if ((!text && !s.attachments.length) || text.length > 280 || !clubId || !who) return;
        const post: Post = {
          id: uid(),
          clubId,
          personIds: [who, ...s.contributors],
          text,
          items: s.attachments,
          createdAt: Date.now(),
          likes: [],
          boosts: [],
          comments: [],
        };
        window.clearTimeout(timers.current.post);
        /* In the feed at once. It used to wait 2.3s behind a paper plane and
           then drop in whole; the composer's own words now carry it there
           (lib/motion), so the post is on screen from the first frame. */
        markArrived([post.id]);
        inFlightRef.current.add(post.id);
        patchData((prev) => ({ posts: [post, ...prev.posts.filter((p) => p.id !== post.id)] }));
        setUi({ attachments: [], contributors: [], posting: true });
        remote(
          backend.write.publish(post).finally(() => {
            inFlightRef.current.delete(post.id);
          }),
        );
        /* long enough to swallow a double tap, short enough to post again */
        timers.current.post = window.setTimeout(() => setUi({ posting: false }), 450);
      },

      toggleLike: (postId) => {
        const who = meNow()!;
        const on = !dataRef.current.posts.find((p) => p.id === postId)?.likes.includes(who);
        mutatePost(postId, (p) => ({
          ...p,
          likes: on ? [...p.likes, who] : p.likes.filter((x) => x !== who),
        }));
        remote(backend.write.setReaction(postId, 'like', on));
      },
      toggleBoost: (postId) => {
        const who = meNow()!;
        const on = !dataRef.current.posts.find((p) => p.id === postId)?.boosts.includes(who);
        /* a boost made while wearing a club's hat is the club's boost, and says
           so on the card; taking it back clears the attribution with it */
        const hat = on ? actingAsClub() : undefined;
        mutatePost(postId, (p) => {
          const as = { ...(p.boostedAs || {}) };
          if (hat) as[who] = hat;
          else delete as[who];
          return {
            ...p,
            boosts: on ? [...p.boosts, who] : p.boosts.filter((x) => x !== who),
            boostedAs: Object.keys(as).length ? as : undefined,
          };
        });
        remote(backend.write.setReaction(postId, 'boost', on, hat));
      },
      toggleSave: (postId) => {
        const on = !dataRef.current.saved.includes(postId);
        patchData((d) => ({
          saved: on ? [postId, ...d.saved] : d.saved.filter((x) => x !== postId),
        }));
        flash(on ? 'saved' : 'removed from saved');
        remote(backend.write.setSaved(postId, on));
      },
      deletePost: (postId) => {
        const post = dataRef.current.posts.find((p) => p.id === postId);
        if (!post) return;
        patchData((d) => ({
          posts: d.posts.filter((p) => p.id !== postId),
          saved: d.saved.filter((x) => x !== postId),
        }));
        updateUi((s) => ({
          postMenu: null,
          screen: s.screen === 'post' && s.openPost === postId ? s.backTo || 'feed' : s.screen,
        }));
        flash('post deleted');
        if (backend.mode === 'local') {
          post.items.forEach((it) => it.fileId && deleteFile(it.fileId).catch(() => undefined));
        }
        remote(backend.write.deletePost(post));
      },
      togglePostMenu: (postId) => updateUi((s) => ({ postMenu: s.postMenu === postId ? null : postId })),
      toggleContributorsPanel: (postId) =>
        updateUi((s) => ({ openContribs: s.openContribs === postId ? null : postId })),
      sendReply: (postId) => {
        const s = uiRef.current;
        const text = s.replyDraft.trim();
        const who = meNow();
        if (!text || !who) return;
        setUi({ replyDraft: '', replyTo: null });
        const comment: Comment = {
          id: uid(),
          personId: who,
          text,
          createdAt: Date.now(),
          likes: [],
          boosts: [],
          parentId: s.replyTo || undefined,
          /* only a club you are actually in; the database checks this too */
          /* only a club you are actually in; the database checks this too.
             asked inline rather than through lib/derive, which imports from
             here — a cycle that survives the dev server and not the bundle. */
          asClubId: actingAsClub(),
        };
        markArrived([comment.id]);
        mutatePost(postId, (p) => ({ ...p, comments: [...p.comments, comment] }));
        remote(backend.write.addComment(postId, comment));
      },
      replyToComment: (commentId) =>
        setUi({ replyTo: commentId, commentMenu: null, replyDraft: '' }),
      toggleCommentMenu: (commentId) =>
        updateUi((s) => ({ commentMenu: s.commentMenu === commentId ? null : commentId })),
      setActingAs: (clubId) => setUi({ actingAs: clubId }),
      deleteComment: (postId, commentId) => {
        /* a reply to it goes with it, the way the database cascades */
        mutatePost(postId, (p) => ({
          ...p,
          comments: p.comments.filter((c) => c.id !== commentId && c.parentId !== commentId),
        }));
        setUi({ commentMenu: null });
        flash('comment deleted');
        remote(backend.write.deleteComment(commentId));
      },
      toggleCommentBoost: (postId, commentId) => {
        const who = meNow()!;
        const comment = dataRef.current.posts
          .find((p) => p.id === postId)
          ?.comments.find((c) => c.id === commentId);
        const on = !comment?.boosts.includes(who);
        mutatePost(postId, (p) => ({
          ...p,
          comments: p.comments.map((c) =>
            c.id === commentId
              ? { ...c, boosts: on ? [...c.boosts, who] : c.boosts.filter((x) => x !== who) }
              : c,
          ),
        }));
        remote(backend.write.setCommentReaction(commentId, 'boost', on));
      },
      toggleCommentLike: (postId, commentId) => {
        const who = meNow()!;
        const comment = dataRef.current.posts
          .find((p) => p.id === postId)
          ?.comments.find((c) => c.id === commentId);
        const on = !comment?.likes.includes(who);
        mutatePost(postId, (p) => ({
          ...p,
          comments: p.comments.map((c) =>
            c.id === commentId
              ? { ...c, likes: on ? [...c.likes, who] : c.likes.filter((x) => x !== who) }
              : c,
          ),
        }));
        remote(backend.write.setCommentReaction(commentId, 'like', on));
      },
      vote: (postId, itemId, optionId) => {
        const who = meNow()!;
        const item = dataRef.current.posts.find((p) => p.id === postId)?.items.find((i) => i.id === itemId);
        const already = item?.pollOptions?.find((o) => o.id === optionId)?.votes.includes(who);
        mutatePost(postId, (p) => ({
          ...p,
          items: p.items.map((it) =>
            it.id !== itemId
              ? it
              : {
                  ...it,
                  pollOptions: (it.pollOptions || []).map((o) => ({
                    ...o,
                    votes:
                      o.id === optionId && !already
                        ? [...o.votes.filter((v) => v !== who), who]
                        : o.votes.filter((v) => v !== who),
                  })),
                },
          ),
        }));
        remote(backend.write.vote(itemId, already ? null : optionId));
      },

      openLightbox: (list, at) => setUi({ lbList: list, lightbox: at }),
      closeLightbox: () => setUi({ lightbox: null, lbList: [] }),
      stepLightbox: (delta, len) =>
        updateUi((s) => ({ lightbox: ((((s.lightbox || 0) + delta) % len) + len) % len })),

      openShare: (postId, commentId) =>
        setUi({ shareOf: postId, shareComment: commentId || null, sentTo: {} }),
      closeShare: () => setUi({ shareOf: null, shareComment: null, sentTo: {} }),
      shareTo: (threadId, postId) => {
        /* a shared comment arrives as what was said, above the post it was said
           under — the card alone would drop the remark being pointed at */
        const said = uiRef.current.shareComment
          ? dataRef.current.posts
              .find((p) => p.id === postId)
              ?.comments.find((c) => c.id === uiRef.current.shareComment)?.text
          : '';
        const entry: Message = {
          id: uid(),
          personId: meNow()!,
          text: said ? `"${said}"` : '',
          createdAt: Date.now(),
          media: [],
          sharePostId: postId,
        };
        patchData((d) => ({
          threads: d.threads.map((t) =>
            t.id === threadId ? { ...t, msgs: [...t.msgs, entry], readAt: entry.createdAt } : t,
          ),
        }));
        updateUi((s) => ({ sentTo: { ...s.sentTo, [threadId]: true } }));
        remote(backend.write.sendMessage(threadId, entry));
      },

      openThread,
      closeThread: () => setUi({ openThread: null, msgDraft: '' }),
      threadWith: (personId) => {
        setUi({ screen: 'messages' });
        void ensureThread('dm', personId)
          .then(openThread)
          .catch((e) => flash(e instanceof Error ? e.message.toLowerCase() : "that chat didn't open"));
      },
      threadForClub: (clubId) => {
        setUi({ screen: 'messages' });
        void ensureThread('room', clubId)
          .then(openThread)
          .catch((e) => flash(e instanceof Error ? e.message.toLowerCase() : "that room didn't open"));
      },
      /**
       * A group. Unlike a dm or a room it is never reused — two people can
       * want two different groups with the same three members, and the thing
       * that tells them apart is the name, which is theirs to pick.
       */
      threadWithPeople: (personIds, title) => {
        const d = dataRef.current;
        const others = [...new Set(personIds.filter((p) => p && p !== d.meId))];
        if (!others.length) return;
        const thread: Thread = {
          id: uid(),
          kind: 'group',
          title: title.trim() || undefined,
          memberIds: [...new Set([d.meId || '', ...others].filter(Boolean))],
          msgs: [],
          readAt: Date.now(),
        };
        setUi({ screen: 'messages' });
        void backend.write
          .createThread(thread, others)
          .then((id) => {
            patchData((prev) =>
              prev.threads.some((t) => t.id === id) ? {} : { threads: [{ ...thread, id }, ...prev.threads] },
            );
            openThread(id);
          })
          .catch((e) => flash(e instanceof Error ? e.message.toLowerCase() : "that group didn't open"));
      },
      renameThread: (threadId, title) => {
        const clean = title.trim();
        patchData((d) => ({
          threads: d.threads.map((t) =>
            t.id === threadId ? { ...t, title: clean || undefined } : t,
          ),
        }));
        remote(backend.write.renameThread(threadId, clean));
      },
      sendMsg: () => {
        const s = uiRef.current;
        const text = s.msgDraft.trim();
        if ((!text && !s.msgStaged.length) || !s.openThread) return;
        const entry: Message = {
          id: uid(),
          personId: meNow()!,
          text,
          createdAt: Date.now(),
          media: s.msgStaged,
        };
        const threadId = s.openThread;
        markArrived([entry.id]);
        patchData((d) => ({
          threads: d.threads.map((t) =>
            t.id === threadId ? { ...t, msgs: [...t.msgs, entry], readAt: entry.createdAt } : t,
          ),
        }));
        setUi({ msgDraft: '', msgStaged: [], msgAttachOpen: false });
        remote(backend.write.sendMessage(threadId, entry));
      },
      stageMsg: (media) =>
        updateUi((s) => ({ msgStaged: [...s.msgStaged, media], msgAttachOpen: false })),
      unstageMsg: (fileId) =>
        updateUi((s) => {
          if (s.msgStaged.some((m) => m.fileId === fileId)) deleteFile(fileId).catch(() => undefined);
          return { msgStaged: s.msgStaged.filter((m) => m.fileId !== fileId) };
        }),
      toggleMsgAttach: () => updateUi((s) => ({ msgAttachOpen: !s.msgAttachOpen })),

      addTodo: () => {
        const s = uiRef.current;
        const d = dataRef.current;
        const title = s.todoDraft.trim();
        const clubId = s.todoClub || d.postTo || d.clubs[0]?.id;
        if (!title || !clubId) return;
        const todo: Todo = {
          id: uid(),
          clubId,
          title,
          due: 'no date yet',
          done: false,
          createdAt: Date.now(),
        };
        setUi({ todoDraft: '' });
        patchData((prev) => ({ todos: [todo, ...prev.todos] }));
        remote(backend.write.addTodo(todo));
      },
      toggleTodo: (id) => {
        const was = dataRef.current.todos.find((t) => t.id === id);
        if (!was) return;
        const done = !was.done;
        const at = Date.now();
        patchData((d) => ({
          todos: d.todos.map((t) =>
            t.id === id
              ? { ...t, done, doneAt: done ? at : undefined, due: done ? 'done just now' : 'no date yet' }
              : t,
          ),
        }));
        remote(backend.write.setTodoDone(id, done, at));
      },
      removeTodo: (id) => {
        patchData((d) => ({ todos: d.todos.filter((t) => t.id !== id) }));
        remote(backend.write.removeTodo(id));
      },

      addSession: (input) => {
        const session: Session = { id: uid(), ...input };
        patchData((d) => ({ sessions: [...d.sessions, session] }));
        remote(backend.write.addSession(session));
      },
      removeSession: (id) => {
        patchData((d) => ({ sessions: d.sessions.filter((s) => s.id !== id) }));
        remote(backend.write.removeSession(id));
      },

      markNoticesSeen: () => {
        const d = dataRef.current;
        if (!d.meId || !unseenNotices(d).length) return;
        const at = Date.now();
        patchData(() => ({ noticesSeenAt: at }));
        remote(backend.write.markNoticesSeen(at));
      },

      exportEverything: () => {
        backend.exportAll(dataRef.current);
        flash('data exported');
      },
      resetEverything: () => {
        backend.resetAll().then(() => {
          setData(EMPTY_DATA);
          setUi_({ ...initialUi, booting: false });
        });
      },
      importFromDevice: async () => {
        const summary = await backend.importLocal();
        flash(`uploaded ${summary.clubs} ${summary.clubs === 1 ? 'club' : 'clubs'} and ${summary.posts} ${summary.posts === 1 ? 'post' : 'posts'}`);
        return summary;
      },

      requireMe: (reason, run) => gate(reason, run),
      closeSetup: () => {
        pendingRef.current = null;
        setUi({ setupOpen: false, setupReason: '' });
      },

      signUp: async (input) => {
        if (backend.mode === 'local') {
          const avatarId = input.avatar ? await putFile(input.avatar, 'avatar') : input.avatarId;
          base.saveProfile({
            name: input.name,
            handle: input.username ? handleOf(input.username) : handleFor(input.name),
            role: input.role,
            avatarId,
          });
          return;
        }
        const { needsEmailConfirmation } = await backend.signUp(input);
        if (needsEmailConfirmation) {
          pendingRef.current = null;
          setUi({ setupOpen: false, setupReason: '' });
          flash('check your email to finish signing up');
          return;
        }
        /* the picture could not go up before there was an account to own it */
        if (input.avatar) {
          try {
            const avatarId = await putFile(input.avatar, 'avatar');
            const who = personById(dataRef.current, dataRef.current.meId || undefined) || ({} as Person);
            await backend.write.saveProfile(who, { avatarId });
            await backend.refresh();
          } catch (err) {
            console.warn(err);
            flash("signed up, but the picture didn't upload");
          }
        }
        setUi({ setupOpen: false, setupReason: '' });
      },
      signIn: async (email, password) => {
        await backend.signIn(email, password);
        setUi({ setupOpen: false, setupReason: '' });
      },
      signOut: async () => {
        pendingRef.current = null;
        await backend.signOut();
        setUi_({ ...initialUi, booting: false });
        flash('signed out');
      },
      setUsername: async (username) => {
        await backend.setUsername(username);
        const who = meNow();
        if (who) {
          patchData((d) => ({
            people: d.people.map((p) => (p.id === who ? { ...p, handle: handleOf(username) } : p)),
          }));
        }
        flash(`you're ${handleOf(username)} now`);
      },
      changePassword: async (password) => {
        await backend.changePassword(password);
        flash('password changed');
      },
    };

    /* Reading, searching, opening a post and drafting all work signed out.
       These are the ones that put your name on something. */
    const NEEDS_ME: Partial<Record<keyof FrankerActions, string>> = {
      publish: 'post this',
      toggleLike: 'like a post',
      toggleBoost: 'boost a post',
      toggleSave: 'save a post',
      deletePost: 'delete a post',
      sendReply: 'reply',
      toggleCommentLike: 'like a reply',
      vote: 'vote',
      toggleFollow: 'follow a club',
      updateClub: 'edit a club',
      deleteClub: 'delete a club',
      removeMember: 'remove a member',
      requestToJoin: 'ask to join a club',
      answerInvite: 'answer an invitation',
      answerRequest: 'answer a request',
      revokeInvite: 'withdraw an invitation',
      threadWith: 'send a message',
      threadForClub: 'open a club room',
      threadWithPeople: 'start a group chat',
      sendMsg: 'send a message',
      shareTo: 'share a post',
      addTodo: 'add a todo',
      toggleTodo: 'check something off',
      removeTodo: 'remove a todo',
      removeSession: 'remove something coming up',
    };

    /* createClub, addMember and addSession are deliberately NOT in that list.
       Their forms close themselves after calling, so gating them here would
       tear the form down while the sheet is still asking for a name and lose
       what was typed. They call requireMe() at the call site instead, with the
       teardown inside the queued closure. */

    for (const [key, reason] of Object.entries(NEEDS_ME)) {
      const k = key as keyof FrankerActions;
      const original = base[k] as (...args: never[]) => unknown;
      // the wrapper keeps the original signature; only the timing changes
      (base as unknown as Record<string, unknown>)[k] = (...args: never[]) =>
        gate(reason, () => {
          original(...args);
        });
    }

    return base;
  }, []);

  /* The queued call runs on the render after the profile lands, so it reads
     fresh data rather than the state we were holding when it was blocked. */
  useEffect(() => {
    if (!pendingRef.current) return;
    if (!data.meId) return;
    const run = pendingRef.current;
    pendingRef.current = null;
    run();
  }, [data.meId]);

  /* Menus used to be closed from here, by asking whether the click landed
     inside a [data-*-menu] box. They are portalled into document.body now, so
     a menu item is never inside its trigger's box — that check would have shut
     the menu before the item it was clicking could run. Dropdown owns outside
     clicks, Escape and scrolling away for all of them. */

  const value = useMemo<Ctx>(
    () => ({
      data,
      ui,
      props: { showRightRail, defaultTab, showEngagementCounts, defaultScreen },
      actions,
      composerRef,
      replyRef,
      vw,
      mode: backend.mode,
    }),
    [data, ui, showRightRail, defaultTab, showEngagementCounts, defaultScreen, actions, vw],
  );

  return <FrankerContext.Provider value={value}>{children}</FrankerContext.Provider>;
}
