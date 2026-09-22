export type ID = string;

export type Screen =
  | 'feed'
  | 'explore'
  | 'clubs'
  | 'gallery'
  | 'logs'
  | 'files'
  | 'notifications'
  | 'messages'
  | 'todo'
  | 'saved'
  | 'settings'
  | 'privacy'
  | 'profile'
  | 'post';

export type FeedTab = 'for you' | 'your clubs';
export type ProfileTab = 'posts' | 'replies' | 'reposts' | 'media';
export type ItemKind = 'photo' | 'video' | 'file' | 'log' | 'link' | 'poll';

/**
 * The id the signed-in person has on this device when there is no server.
 * With a server, `Data.meId` is the account's own uuid instead; nothing
 * outside the local backend should compare against this constant.
 */
export const LOCAL_ME: ID = 'me';

export interface Person {
  id: ID;
  name: string;
  /** "@mira" — on a server this is the account's username */
  handle: string;
  role: string;
  room: string;
  joined: string;
  bio: string;
  /** key into the file store */
  avatarId?: ID;
  /** an uploaded banner picture; wins over the preset when both are set */
  bannerId?: ID;
  /** which of the drawings in components/primitives/Banner sits behind you */
  banner?: string;
}

export interface Club {
  id: ID;
  name: string;
  /** "@optics" — what a club is tagged by, the way a person has a username */
  handle?: string;
  /** "lab B, wednesdays" — where and when it meets */
  where: string;
  avatarId?: ID;
  /** an uploaded banner picture; wins over the preset when both are set */
  bannerId?: ID;
  /** which of the drawings in components/primitives/Banner sits behind it */
  banner?: string;
  memberIds: ID[];
  /** the members who can take somebody off the roster; the creator starts as one */
  adminIds: ID[];
  /**
   * The one club everybody is in from the moment they sign up. It has no
   * administrator and cannot be edited, joined or left by anybody's decision —
   * it is somewhere to post, not somewhere with a door.
   */
  general?: boolean;
  createdAt: number;
  /** who made it; on a server only they can delete it */
  createdBy?: ID;
}

export interface LogRow {
  id: ID;
  k: string;
  v: string;
}

export interface PollOption {
  id: ID;
  text: string;
  votes: ID[];
}

export interface PostItem {
  id: ID;
  kind: ItemKind;
  /** photo, video, file and sketch all keep their bytes in the file store */
  fileId?: ID;
  fileName?: string;
  fileSize?: number;
  mime?: string;
  /** the line under a photo or clip */
  caption?: string;
  /** seconds, measured off the file once it plays */
  duration?: number;
  logTitle?: string;
  logDate?: string;
  logSigners?: string;
  logRows?: LogRow[];
  url?: string;
  pollOptions?: PollOption[];
}

export interface Comment {
  id: ID;
  personId: ID;
  text: string;
  createdAt: number;
  likes: ID[];
  /** who reposted it, the way a post has boosts */
  boosts: ID[];
  /** the comment this answers, when it answers one rather than the post */
  parentId?: ID;
  /**
   * The club this was said as, when somebody spoke for one rather than for
   * themselves. personId is still the account that wrote it — a hat, not a
   * disguise — and the database checks you are in the club before it lets you
   * wear it.
   */
  asClubId?: ID;
}

export interface Post {
  id: ID;
  clubId: ID;
  /** everyone who worked on it, poster first */
  personIds: ID[];
  text: string;
  items: PostItem[];
  createdAt: number;
  likes: ID[];
  boosts: ID[];
  /** for a boost made as a club: which club, by whom */
  boostedAs?: Record<ID, ID>;
  comments: Comment[];
  /** the paper plane is still diving into the club avatar */
  landing?: boolean;
}

export interface MessageMedia {
  fileId: ID;
  name: string;
  mime: string;
}

export interface Message {
  id: ID;
  personId: ID;
  text: string;
  createdAt: number;
  media: MessageMedia[];
  sharePostId?: ID;
}

/**
 * A dm, a club's room, or a group.
 *
 * All three are the same thing with a different subject: two people, a club,
 * or a name somebody typed. `memberIds` is everyone in the thread including
 * you, which is what a group is named from when it has no title.
 */
export interface Thread {
  id: ID;
  kind: 'dm' | 'room' | 'group';
  /** dm: the other person */
  personId?: ID;
  /** club room: the club */
  clubId?: ID;
  /** group: what it is called, if it was given a name */
  title?: string;
  /** everyone in it, you included */
  memberIds: ID[];
  msgs: Message[];
  /** everything before this is read */
  readAt: number;
}

export interface Todo {
  id: ID;
  clubId: ID;
  title: string;
  due: string;
  done: boolean;
  createdAt: number;
  doneAt?: number;
}

export interface Session {
  id: ID;
  clubId: ID;
  when: string;
  what: string;
  note: string;
}

/**
 * A way into a club. Either addressed to an account, or waiting at an email
 * address until somebody signs up with it — `personId` is filled in at that
 * point and `email` is cleared, so an invitation is only ever answerable by
 * the person it names.
 */
export interface Invite {
  id: ID;
  clubId: ID;
  /** the account it is addressed to, once there is one */
  personId?: ID;
  /** the address it is waiting at, until then */
  email?: string;
  /** the member who sent it */
  invitedBy?: ID;
  state: 'pending' | 'accepted' | 'declined' | 'revoked';
  createdAt: number;
}

/** somebody asking to join a club, for a member to answer */
export interface JoinRequest {
  id: ID;
  clubId: ID;
  personId: ID;
  note: string;
  state: 'pending' | 'approved' | 'declined' | 'withdrawn';
  createdAt: number;
}

/** something someone else did that touches you — the notifications screen */
export type NoticeKind =
  | 'like'
  | 'boost'
  | 'reply'
  | 'mention'
  | 'vote'
  | 'follow'
  | 'member'
  | 'invite'
  | 'request';

export interface Notice {
  id: ID;
  kind: NoticeKind;
  /** who did it */
  personId: ID;
  /** the post it happened on, for like / boost / reply / vote */
  postId?: ID;
  /** the club, for member (you were added) and for context on a post */
  clubId?: ID;
  /** the invite or request this is about, so the notice can answer it */
  refId?: ID;
  createdAt: number;
}

/**
 * One follow. `followeeId` is a person or a club — the two tables behind it
 * are separate on the server and the same idea here.
 */
export interface Follow {
  followerId: ID;
  followeeId: ID;
}

/** one entry in the lightbox reel */
export interface MediaRef {
  itemId: ID;
  postId: ID;
  clubId: ID;
  kind: 'photo' | 'video';
  fileId?: ID;
  caption: string;
}

/** everything that survives a reload */
export interface Data {
  /** who is signed in — a person id in `people`, or null while looking around */
  meId: ID | null;
  people: Person[];
  clubs: Club[];
  posts: Post[];
  threads: Thread[];
  todos: Todo[];
  sessions: Session[];
  /** club and person ids you follow */
  follows: ID[];
  /** every follow in the school, so a profile can show who follows it */
  followEdges: Follow[];
  /** post ids you bookmarked, newest first */
  saved: ID[];
  /** invitations you have been sent, and ones your clubs have sent out */
  invites: Invite[];
  /** requests you have made, and ones waiting on your clubs */
  joinRequests: JoinRequest[];
  /** what other people did to your posts and clubs, newest first */
  notices: Notice[];
  /** notices at or before this were seen */
  noticesSeenAt: number;
  /** the club the composer is pointed at */
  postTo: ID | null;
}

export const EMPTY_DATA: Data = {
  meId: null,
  people: [],
  clubs: [],
  posts: [],
  threads: [],
  todos: [],
  sessions: [],
  follows: [],
  followEdges: [],
  saved: [],
  invites: [],
  joinRequests: [],
  notices: [],
  noticesSeenAt: 0,
  postTo: null,
};
