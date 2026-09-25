import type {
  Club,
  Comment,
  Data,
  ID,
  Invite,
  JoinRequest,
  Message,
  Person,
  Post,
  Session,
  Thread,
  Todo,
} from '@/data/types';

/**
 * Where the app's data lives. Two implementations: `local` keeps everything on
 * this device (localStorage + IndexedDB), `server` keeps it in the Supabase
 * stack in infra/. The store talks to whichever one is active through this
 * interface and never to either directly.
 */
export type BackendMode = 'local' | 'server';

/** which bucket a file goes to — on a server this is a security decision */
export type FilePurpose = 'avatar' | 'post' | 'dm';

export interface SignUpInput {
  email: string;
  password: string;
  username: string;
  name: string;
  role: string;
  avatarId?: ID;
}

export interface FileStore {
  /** store bytes, hand back the id that goes into app state */
  put(blob: Blob, purpose: FilePurpose): Promise<ID>;
  /** a photo and its feed-sized copy, stored side by side (see lib/variants) */
  putPicture(full: Blob, thumb: Blob | null, purpose: FilePurpose): Promise<ID>;
  /** a url the browser can render; null when the file is gone */
  url(id: ID): Promise<string | null>;
  /** the url if it is already known, without waiting */
  urlSync(id: ID): string | null;
  remove(id: ID): Promise<void>;
  /** write the file to the user's disk under its own name */
  download(id: ID, name: string): Promise<boolean>;
  /** the raw bytes, for the import */
  blob(id: ID): Promise<Blob | undefined>;
}

/**
 * One method per thing the store writes. The store applies the change to its
 * own copy of the data first and calls the matching method after, so the
 * screen never waits on the network. On the local backend every one of these
 * is a no-op: the whole `Data` object is saved instead.
 */
export interface Writes {
  saveProfile(person: Person, patch: Partial<Person>): Promise<void>;
  createClub(club: Club): Promise<void>;
  updateClub(id: ID, patch: Partial<Club>): Promise<void>;
  deleteClub(id: ID): Promise<void>;
  addMember(clubId: ID, person: Person, roomThreadId: ID | null): Promise<void>;
  removeMember(clubId: ID, personId: ID): Promise<void>;
  setClubAdmin(clubId: ID, personId: ID, on: boolean): Promise<void>;
  /**
   * The three ways into a club. None of these writes the roster directly —
   * on a server every one is a security definer function that checks the
   * thing that makes the join legitimate, because the client is not allowed
   * to insert into club_members at all.
   */
  inviteToClub(invite: Invite): Promise<void>;
  answerInvite(inviteId: ID, accept: boolean, roomThreadId: ID | null): Promise<void>;
  revokeInvite(inviteId: ID): Promise<void>;
  requestToJoin(request: JoinRequest): Promise<void>;
  answerRequest(request: JoinRequest, approve: boolean, roomThreadId: ID | null): Promise<void>;
  setFollow(id: ID, isClub: boolean, on: boolean): Promise<void>;
  publish(post: Post): Promise<void>;
  deletePost(post: Post): Promise<void>;
  setReaction(postId: ID, kind: 'like' | 'boost', on: boolean, asClubId?: ID): Promise<void>;
  addComment(postId: ID, comment: Comment): Promise<void>;
  setCommentReaction(commentId: ID, kind: 'like' | 'boost', on: boolean): Promise<void>;
  deleteComment(commentId: ID): Promise<void>;
  vote(itemId: ID, optionId: ID | null): Promise<void>;
  /**
   * Makes the thread and everybody in it in one call, and hands back the id to
   * open — which is the one it was given, or the room or dm that already
   * existed. It used to be two writes from the client; when the second failed
   * the first stayed, invisible to everyone, and for a club room the unique
   * index then blocked the real one forever.
   */
  createThread(thread: Thread, participantIds: ID[]): Promise<ID>;
  renameThread(threadId: ID, title: string): Promise<void>;
  sendMessage(threadId: ID, message: Message): Promise<void>;
  markRead(threadId: ID, at: number): Promise<void>;
  addTodo(todo: Todo): Promise<void>;
  setTodoDone(id: ID, done: boolean, at: number): Promise<void>;
  removeTodo(id: ID): Promise<void>;
  addSession(session: Session): Promise<void>;
  removeSession(id: ID): Promise<void>;
  setSaved(postId: ID, on: boolean): Promise<void>;
  markNoticesSeen(at: number): Promise<void>;
}

export interface ImportSummary {
  clubs: number;
  posts: number;
  todos: number;
  sessions: number;
  files: number;
  /** what could not come along, in words */
  skipped: string[];
}

export interface Backend {
  readonly mode: BackendMode;
  files: FileStore;
  write: Writes;

  /** the data to start with, and whether someone is signed in */
  boot(): Promise<Data>;
  /**
   * Fresh data arrives here — after sign-in and sign-out, and whenever the
   * server says something changed. The local backend never calls it.
   */
  onData(cb: (data: Data) => void): () => void;
  /** re-read everything from wherever it lives */
  refresh(): Promise<void>;

  /** local: the whole state, written back after every change; server: nothing */
  persist(data: Data): void;

  /** local: make the profile on this device; server: create the account */
  signUp(input: SignUpInput): Promise<{ needsEmailConfirmation: boolean }>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  usernameAvailable(username: string): Promise<boolean>;
  setUsername(username: string): Promise<void>;
  changePassword(password: string): Promise<void>;
  /** the address the account signed up with, when there is one */
  email(): string | null;

  exportAll(data: Data): void;
  /** local: wipe this device; server: sign out and forget cached files */
  resetAll(): Promise<void>;

  /** server only: push what is in this browser's local store up, once */
  importLocal(): Promise<ImportSummary>;
  /** is there local data waiting to be imported? */
  hasLocalData(): boolean;
}

/** the writes on a backend that keeps the whole state instead */
export const NO_WRITES: Writes = {
  saveProfile: async () => undefined,
  createClub: async () => undefined,
  updateClub: async () => undefined,
  deleteClub: async () => undefined,
  addMember: async () => undefined,
  removeMember: async () => undefined,
  setClubAdmin: async () => undefined,
  inviteToClub: async () => undefined,
  answerInvite: async () => undefined,
  revokeInvite: async () => undefined,
  requestToJoin: async () => undefined,
  answerRequest: async () => undefined,
  setFollow: async () => undefined,
  publish: async () => undefined,
  deletePost: async () => undefined,
  setReaction: async () => undefined,
  addComment: async () => undefined,
  setCommentReaction: async () => undefined,
  deleteComment: async () => undefined,
  vote: async () => undefined,
  createThread: async (thread) => thread.id,
  renameThread: async () => undefined,
  sendMessage: async () => undefined,
  markRead: async () => undefined,
  addTodo: async () => undefined,
  setTodoDone: async () => undefined,
  removeTodo: async () => undefined,
  addSession: async () => undefined,
  removeSession: async () => undefined,
  setSaved: async () => undefined,
  markNoticesSeen: async () => undefined,
};
