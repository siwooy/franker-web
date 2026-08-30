export type ID = string;

export type Screen =
  | 'feed'
  | 'clubs'
  | 'gallery'
  | 'logs'
  | 'files'
  | 'messages'
  | 'todo'
  | 'profile'
  | 'post';

export type FeedTab = 'for you' | 'your clubs';
export type ProfileTab = 'posts' | 'replies' | 'reposts' | 'media';
export type ItemKind = 'photo' | 'video' | 'file' | 'log' | 'link' | 'poll';

/** the signed-in member is a person like any other, with a fixed id */
export const ME: ID = 'me';

export interface Person {
  id: ID;
  name: string;
  handle: string;
  role: string;
  room: string;
  joined: string;
  bio: string;
  /** key into the file store */
  avatarId?: ID;
}

export interface Club {
  id: ID;
  name: string;
  /** "lab B, wednesdays" — where and when it meets */
  where: string;
  avatarId?: ID;
  memberIds: ID[];
  createdAt: number;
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

export interface Thread {
  id: ID;
  kind: 'dm' | 'room';
  /** dm */
  personId?: ID;
  /** club room */
  clubId?: ID;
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
  people: Person[];
  clubs: Club[];
  posts: Post[];
  threads: Thread[];
  todos: Todo[];
  sessions: Session[];
  /** club and person ids you follow */
  follows: ID[];
  /** the club the composer is pointed at */
  postTo: ID | null;
}

export const EMPTY_DATA: Data = {
  people: [],
  clubs: [],
  posts: [],
  threads: [],
  todos: [],
  sessions: [],
  follows: [],
  postTo: null,
};
