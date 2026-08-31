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
  ME,
  type Club,
  type Data,
  type FeedTab,
  type ID,
  type MediaRef,
  type Message,
  type MessageMedia,
  type Person,
  type Post,
  type PostItem,
  type ProfileTab,
  type Screen,
  type Session,
  type Thread,
  type Todo,
} from '@/data/types';
import { handleFor, joinedStamp, uid } from '@/lib/format';
import { deleteFile } from '@/lib/files';
import { exportData, loadData, resetAll, saveData } from '@/lib/storage';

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

  draft: string;
  contributors: ID[];
  attachments: PostItem[];
  posting: boolean;
  clubMenu: boolean;
  contribMenu: boolean;
  moreMenu: boolean;
  sketchOpen: boolean;

  openPost: ID | null;
  postMenu: ID | null;
  openContribs: ID | null;
  replyDraft: string;

  openThread: ID | null;
  msgDraft: string;
  msgAttachOpen: boolean;
  msgStaged: MessageMedia[];
  newChatOpen: boolean;

  lightbox: number | null;
  lbList: MediaRef[];

  shareOf: ID | null;
  sentTo: Record<ID, boolean>;

  toast: string;
  query: string;
  todoDraft: string;
  todoClub: ID | null;

  /** the "who are you?" sheet — opened by trying to do something, not by arriving */
  setupOpen: boolean;
  /** what the sheet is standing in the way of, so the copy can say so */
  setupReason: string;
}

const initialUi: UiState = {
  screen: 'feed',
  backTo: 'feed',
  profileOf: ME,
  profileKind: 'person',
  profileTab: 'posts',
  tab: 'for you',
  draft: '',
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
  openThread: null,
  msgDraft: '',
  msgAttachOpen: false,
  msgStaged: [],
  newChatOpen: false,
  lightbox: null,
  lbList: [],
  shareOf: null,
  sentTo: {},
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
  return personById(data, ME);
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

export function threadTitleId(t: Thread): ID {
  return (t.kind === 'room' ? t.clubId : t.personId) || '';
}

export function isUnread(t: Thread): boolean {
  const last = t.msgs[t.msgs.length - 1];
  return !!last && last.personId !== ME && last.createdAt > t.readAt;
}

/** members of a club, minus you */
export function clubMembers(data: Data, clubId: ID | null): Person[] {
  const club = clubById(data, clubId || undefined);
  if (!club) return [];
  return club.memberIds
    .filter((id) => id !== ME)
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
  openProfile: (id: ID, asClub?: boolean) => void;
  openPost: (id: ID) => void;
  flash: (msg: string) => void;
  toggleFollow: (id: ID) => void;

  setPostTo: (id: ID) => void;
  saveProfile: (patch: Partial<Person>) => void;
  createClub: (input: { name: string; where: string; avatarId?: ID }) => Club;
  updateClub: (id: ID, patch: Partial<Club>) => void;
  deleteClub: (id: ID) => void;
  addMember: (clubId: ID, name: string, role?: string) => Person;
  removeMember: (clubId: ID, personId: ID) => void;

  addAttachment: (item: PostItem) => void;
  updateAttachment: (id: ID, patch: Partial<PostItem>) => void;
  removeAttachment: (id: ID) => void;
  toggleContributor: (id: ID) => void;
  publish: () => void;

  toggleLike: (postId: ID) => void;
  toggleBoost: (postId: ID) => void;
  deletePost: (postId: ID) => void;
  togglePostMenu: (postId: ID) => void;
  toggleContributorsPanel: (postId: ID) => void;
  sendReply: (postId: ID) => void;
  toggleCommentLike: (postId: ID, commentId: ID) => void;
  vote: (postId: ID, itemId: ID, optionId: ID) => void;

  openLightbox: (list: MediaRef[], at: number) => void;
  closeLightbox: () => void;
  stepLightbox: (delta: number, len: number) => void;

  openShare: (postId: ID) => void;
  closeShare: () => void;
  shareTo: (threadId: ID, postId: ID) => void;

  openThread: (id: ID) => void;
  closeThread: () => void;
  threadWith: (personId: ID) => void;
  threadForClub: (clubId: ID) => void;

  /** run something that needs a profile, asking for one first if there isn't one */
  requireMe: (reason: string, run: () => void) => void;
  /** dismiss the setup sheet and drop whatever it was standing in the way of */
  closeSetup: () => void;
  sendMsg: () => void;
  stageMsg: (media: MessageMedia) => void;
  unstageMsg: (fileId: ID) => void;
  toggleMsgAttach: () => void;

  addTodo: () => void;
  toggleTodo: (id: ID) => void;
  removeTodo: (id: ID) => void;

  addSession: (input: { clubId: ID; when: string; what: string; note: string }) => void;
  removeSession: (id: ID) => void;

  exportEverything: () => void;
  resetEverything: () => void;
}

interface Ctx {
  data: Data;
  ui: UiState;
  props: Required<FrankerProps>;
  actions: FrankerActions;
  composerRef: RefObject<HTMLTextAreaElement | null>;
  replyRef: RefObject<HTMLInputElement | null>;
  vw: number;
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
  const [data, setData] = useState<Data>(loadData);
  const [ui, setUi_] = useState<UiState>(() => ({ ...initialUi, tab: defaultTab, screen: defaultScreen }));

  const dataRef = useRef(data);
  dataRef.current = data;
  const uiRef = useRef(ui);
  uiRef.current = ui;

  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const replyRef = useRef<HTMLInputElement | null>(null);
  /** the write that was interrupted by the setup sheet, waiting for a profile */
  const pendingRef = useRef<(() => void) | null>(null);
  const vw = useViewportWidth();

  const timers = useRef<{ toast?: number; post?: number; land?: number; drop?: number; save?: number }>({});

  /* every change is written back, coalesced so typing doesn't hammer localStorage */
  useEffect(() => {
    window.clearTimeout(timers.current.save);
    timers.current.save = window.setTimeout(() => saveData(data), 250);
  }, [data]);

  useEffect(() => {
    const owned = timers.current;
    return () => {
      window.clearTimeout(owned.toast);
      window.clearTimeout(owned.post);
      window.clearTimeout(owned.land);
      window.clearTimeout(owned.drop);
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
      setUi({ openThread: id, msgDraft: '', msgAttachOpen: false, msgStaged: [], newChatOpen: false });
      patchData((d) => ({
        threads: d.threads.map((t) => (t.id === id ? { ...t, readAt: Date.now() } : t)),
      }));
    };

    const ensureThread = (kind: 'dm' | 'room', subjectId: ID): ID => {
      const existing = dataRef.current.threads.find((t) =>
        kind === 'dm' ? t.personId === subjectId : t.clubId === subjectId,
      );
      if (existing) return existing.id;
      const thread: Thread = {
        id: uid(),
        kind,
        personId: kind === 'dm' ? subjectId : undefined,
        clubId: kind === 'room' ? subjectId : undefined,
        msgs: [],
        readAt: Date.now(),
      };
      patchData((d) => ({ threads: [thread, ...d.threads] }));
      return thread.id;
    };

    /**
     * Anything that writes needs to know who you are. Rather than walling off
     * the whole app at boot, the call queues itself, the "who are you?" sheet
     * opens saying what it is standing in the way of, and the queued call runs
     * itself once the profile exists (see the effect below the memo).
     */
    const gate = (reason: string, run: () => void) => {
      if (dataRef.current.people.some((p) => p.id === ME)) {
        run();
        return;
      }
      pendingRef.current = run;
      setUi({ setupOpen: true, setupReason: reason });
    };

    const base: FrankerActions = {
      setUi,
      updateUi,

      go: (screen) => setUi({ screen, openContribs: null, newChatOpen: false }),
      goPost: () => {
        setUi({ screen: 'feed' });
        window.setTimeout(() => composerRef.current?.focus(), 60);
      },
      goBack: () => updateUi((s) => ({ screen: s.backTo || 'feed' })),
      openProfile,
      openPost,
      flash,
      toggleFollow: (id) =>
        patchData((d) => ({
          follows: d.follows.includes(id) ? d.follows.filter((f) => f !== id) : [...d.follows, id],
        })),

      setPostTo: (id) => {
        patchData(() => ({ postTo: id }));
        setUi({ clubMenu: false, contributors: [] });
      },

      saveProfile: (patch) => {
        /* closing here rather than in the sheet keeps the queued write alive —
           closeSetup() drops it, this does not */
        setUi({ setupOpen: false, setupReason: '' });
        patchData((d) => {
          const existing = personById(d, ME);
          const now = Date.now();
          const next: Person = {
            id: ME,
            name: patch.name ?? existing?.name ?? '',
            handle: patch.handle ?? existing?.handle ?? handleFor(patch.name || 'you'),
            role: patch.role ?? existing?.role ?? '',
            room: patch.room ?? existing?.room ?? '',
            joined: existing?.joined ?? joinedStamp(now),
            bio: patch.bio ?? existing?.bio ?? '',
            avatarId: 'avatarId' in patch ? patch.avatarId : existing?.avatarId,
          };
          return {
            people: existing ? d.people.map((p) => (p.id === ME ? next : p)) : [next, ...d.people],
          };
        });
      },

      createClub: ({ name, where, avatarId }) => {
        const club: Club = {
          id: uid(),
          name,
          where,
          avatarId,
          memberIds: [ME],
          createdAt: Date.now(),
        };
        patchData((d) => ({
          clubs: [...d.clubs, club],
          follows: [...d.follows, club.id],
          postTo: d.postTo || club.id,
        }));
        return club;
      },
      updateClub: (id, patch) =>
        patchData((d) => ({ clubs: d.clubs.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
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
      },
      addMember: (clubId, name, role = '') => {
        const person: Person = {
          id: uid(),
          name,
          handle: handleFor(name),
          role,
          room: '',
          joined: joinedStamp(Date.now()),
          bio: '',
        };
        patchData((d) => ({
          people: [...d.people, person],
          clubs: d.clubs.map((c) =>
            c.id === clubId ? { ...c, memberIds: [...c.memberIds, person.id] } : c,
          ),
        }));
        return person;
      },
      removeMember: (clubId, personId) =>
        patchData((d) => ({
          clubs: d.clubs.map((c) =>
            c.id === clubId ? { ...c, memberIds: c.memberIds.filter((m) => m !== personId) } : c,
          ),
        })),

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

      publish: () => {
        const s = uiRef.current;
        const d = dataRef.current;
        const text = s.draft.trim();
        const clubId = d.postTo;
        if ((!text && !s.attachments.length) || text.length > 280 || !clubId) return;
        const post: Post = {
          id: uid(),
          clubId,
          personIds: [ME, ...s.contributors],
          text,
          items: s.attachments,
          createdAt: Date.now(),
          likes: [],
          boosts: [],
          comments: [],
        };
        window.clearTimeout(timers.current.post);
        window.clearTimeout(timers.current.land);
        window.clearTimeout(timers.current.drop);
        setUi({ draft: '', attachments: [], contributors: [], posting: true });
        /* the post only drops into the feed once the paper plane has left the button */
        timers.current.drop = window.setTimeout(() => {
          patchData((prev) => ({ posts: [{ ...post, landing: true }, ...prev.posts] }));
          timers.current.land = window.setTimeout(
            () => mutatePost(post.id, (q) => ({ ...q, landing: false })),
            1300,
          );
        }, 2320);
        timers.current.post = window.setTimeout(() => setUi({ posting: false }), 3700);
      },

      toggleLike: (postId) =>
        mutatePost(postId, (p) => ({
          ...p,
          likes: p.likes.includes(ME) ? p.likes.filter((x) => x !== ME) : [...p.likes, ME],
        })),
      toggleBoost: (postId) =>
        mutatePost(postId, (p) => ({
          ...p,
          boosts: p.boosts.includes(ME) ? p.boosts.filter((x) => x !== ME) : [...p.boosts, ME],
        })),
      deletePost: (postId) => {
        const post = dataRef.current.posts.find((p) => p.id === postId);
        post?.items.forEach((it) => it.fileId && deleteFile(it.fileId).catch(() => undefined));
        patchData((d) => ({ posts: d.posts.filter((p) => p.id !== postId) }));
        updateUi((s) => ({
          postMenu: null,
          screen: s.screen === 'post' && s.openPost === postId ? s.backTo || 'feed' : s.screen,
        }));
        flash('post deleted');
      },
      togglePostMenu: (postId) => updateUi((s) => ({ postMenu: s.postMenu === postId ? null : postId })),
      toggleContributorsPanel: (postId) =>
        updateUi((s) => ({ openContribs: s.openContribs === postId ? null : postId })),
      sendReply: (postId) => {
        const text = uiRef.current.replyDraft.trim();
        if (!text) return;
        setUi({ replyDraft: '' });
        mutatePost(postId, (p) => ({
          ...p,
          comments: [
            ...p.comments,
            { id: uid(), personId: ME, text, createdAt: Date.now(), likes: [] },
          ],
        }));
      },
      toggleCommentLike: (postId, commentId) =>
        mutatePost(postId, (p) => ({
          ...p,
          comments: p.comments.map((c) =>
            c.id === commentId
              ? {
                  ...c,
                  likes: c.likes.includes(ME) ? c.likes.filter((x) => x !== ME) : [...c.likes, ME],
                }
              : c,
          ),
        })),
      vote: (postId, itemId, optionId) =>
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
                      o.id === optionId
                        ? o.votes.includes(ME)
                          ? o.votes.filter((v) => v !== ME)
                          : [...o.votes, ME]
                        : o.votes.filter((v) => v !== ME),
                  })),
                },
          ),
        })),

      openLightbox: (list, at) => setUi({ lbList: list, lightbox: at }),
      closeLightbox: () => setUi({ lightbox: null, lbList: [] }),
      stepLightbox: (delta, len) =>
        updateUi((s) => ({ lightbox: ((((s.lightbox || 0) + delta) % len) + len) % len })),

      openShare: (postId) => setUi({ shareOf: postId, sentTo: {} }),
      closeShare: () => setUi({ shareOf: null, sentTo: {} }),
      shareTo: (threadId, postId) => {
        const entry: Message = {
          id: uid(),
          personId: ME,
          text: '',
          createdAt: Date.now(),
          media: [],
          sharePostId: postId,
        };
        patchData((d) => ({
          threads: d.threads.map((t) =>
            t.id === threadId ? { ...t, msgs: [...t.msgs, entry], readAt: Date.now() } : t,
          ),
        }));
        updateUi((s) => ({ sentTo: { ...s.sentTo, [threadId]: true } }));
      },

      openThread,
      closeThread: () => setUi({ openThread: null, msgDraft: '' }),
      threadWith: (personId) => {
        const id = ensureThread('dm', personId);
        setUi({ screen: 'messages' });
        window.setTimeout(() => openThread(id), 30);
      },
      threadForClub: (clubId) => {
        const id = ensureThread('room', clubId);
        setUi({ screen: 'messages' });
        window.setTimeout(() => openThread(id), 30);
      },
      sendMsg: () => {
        const s = uiRef.current;
        const text = s.msgDraft.trim();
        if ((!text && !s.msgStaged.length) || !s.openThread) return;
        const entry: Message = {
          id: uid(),
          personId: ME,
          text,
          createdAt: Date.now(),
          media: s.msgStaged,
        };
        patchData((d) => ({
          threads: d.threads.map((t) =>
            t.id === s.openThread ? { ...t, msgs: [...t.msgs, entry], readAt: Date.now() } : t,
          ),
        }));
        setUi({ msgDraft: '', msgStaged: [], msgAttachOpen: false });
      },
      stageMsg: (media) =>
        updateUi((s) => ({ msgStaged: [...s.msgStaged, media], msgAttachOpen: false })),
      unstageMsg: (fileId) =>
        updateUi((s) => ({ msgStaged: s.msgStaged.filter((m) => m.fileId !== fileId) })),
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
      },
      toggleTodo: (id) =>
        patchData((d) => ({
          todos: d.todos.map((t) =>
            t.id === id
              ? {
                  ...t,
                  done: !t.done,
                  doneAt: t.done ? undefined : Date.now(),
                  due: t.done ? 'no date yet' : 'done just now',
                }
              : t,
          ),
        })),
      removeTodo: (id) => patchData((d) => ({ todos: d.todos.filter((t) => t.id !== id) })),

      addSession: (input) => {
        const session: Session = { id: uid(), ...input };
        patchData((d) => ({ sessions: [...d.sessions, session] }));
      },
      removeSession: (id) => patchData((d) => ({ sessions: d.sessions.filter((s) => s.id !== id) })),

      exportEverything: () => {
        exportData(dataRef.current);
        flash('data exported');
      },
      resetEverything: () => {
        resetAll().then(() => {
          setData(EMPTY_DATA);
          setUi_({ ...initialUi });
        });
      },

      requireMe: (reason, run) => gate(reason, run),
      closeSetup: () => {
        pendingRef.current = null;
        setUi({ setupOpen: false, setupReason: '' });
      },
    };

    /* Reading, searching, opening a post and drafting all work signed out.
       These are the ones that put your name on something. */
    const NEEDS_ME: Partial<Record<keyof FrankerActions, string>> = {
      publish: 'post this',
      toggleLike: 'like a post',
      toggleBoost: 'boost a post',
      deletePost: 'delete a post',
      sendReply: 'reply',
      toggleCommentLike: 'like a reply',
      vote: 'vote',
      toggleFollow: 'follow a club',
      updateClub: 'edit a club',
      deleteClub: 'delete a club',
      removeMember: 'remove a member',
      threadWith: 'send a message',
      threadForClub: 'open a club room',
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
    if (!data.people.some((p) => p.id === ME)) return;
    const run = pendingRef.current;
    pendingRef.current = null;
    run();
  }, [data.people]);

  /* menus close when you click anywhere outside their own box */
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      const outside = (sel: string) => !t?.closest?.(sel);
      const s = uiRef.current;
      if (s.clubMenu && outside('[data-club-menu]')) actions.setUi({ clubMenu: false });
      if (s.postMenu !== null && outside('[data-post-menu]')) actions.setUi({ postMenu: null });
      if (s.msgAttachOpen && outside('[data-msg-attach]')) actions.setUi({ msgAttachOpen: false });
      if (s.moreMenu && outside('[data-more-menu]')) actions.setUi({ moreMenu: false });
      if (s.contribMenu && outside('[data-contrib-menu]')) actions.setUi({ contribMenu: false });
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [actions]);

  const value = useMemo<Ctx>(
    () => ({
      data,
      ui,
      props: { showRightRail, defaultTab, showEngagementCounts, defaultScreen },
      actions,
      composerRef,
      replyRef,
      vw,
    }),
    [data, ui, showRightRail, defaultTab, showEngagementCounts, defaultScreen, actions, vw],
  );

  return <FrankerContext.Provider value={value}>{children}</FrankerContext.Provider>;
}
