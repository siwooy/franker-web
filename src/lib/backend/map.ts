import type {
  Club,
  Comment,
  Data,
  Follow,
  ID,
  Invite,
  JoinRequest,
  LogRow,
  Message,
  Notice,
  Person,
  Post,
  PostItem,
  Session,
  Thread,
  Todo,
} from '@/data/types';
import { handleOf, joinedStamp } from '../format';
import { mentionsHandle } from '../mentions';
import type { FilePurpose } from './types';

/* The server's rows and the app's Data, and how one becomes the other. Pure
   functions, no network — so the whole translation can be checked without a
   database. */

export const BUCKET: Record<FilePurpose, string> = {
  avatar: 'avatars',
  post: 'media',
  dm: 'dm-media',
};

/** a file id on the server is "<bucket>/<uid>/<uuid>.<ext>" */
export function fileRef(bucket: string, path: string): ID {
  return `${bucket}/${path}`;
}

export function parseFileRef(id: ID): { bucket: string; path: string } | null {
  const slash = id.indexOf('/');
  if (slash <= 0) return null;
  return { bucket: id.slice(0, slash), path: id.slice(slash + 1) };
}

/** the storage_path column never carries the bucket */
export function storagePath(id: ID | undefined): string | null {
  if (!id) return null;
  return parseFileRef(id)?.path ?? null;
}

export function ms(iso: string | null | undefined): number {
  if (!iso) return 0;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : 0;
}

export function iso(t: number): string {
  return new Date(t).toISOString();
}

/* ---------- rows ---------- */

export interface ProfileRow {
  id: string;
  username: string;
  name: string;
  role: string;
  room: string;
  bio: string;
  avatar_path: string | null;
  banner_path: string | null;
  banner: string | null;
  created_at: string;
  notices_seen_at?: string | null;
}
export interface ClubRow {
  id: string;
  name: string;
  handle: string | null;
  general?: boolean | null;
  where_when: string;
  avatar_path: string | null;
  banner_path: string | null;
  banner: string | null;
  created_by: string | null;
  created_at: string;
}
export interface ClubMemberRow {
  club_id: string;
  profile_id: string;
  club_role?: string | null;
  joined_at: string;
  added_by?: string | null;
}
export interface ClubFollowRow {
  profile_id: string;
  club_id: string;
}
export interface ProfileFollowRow {
  follower_id: string;
  followee_id: string;
  created_at?: string | null;
}
export interface PostRow {
  id: string;
  club_id: string;
  author_id: string;
  body: string;
  created_at: string;
}
export interface ContributorRow {
  post_id: string;
  profile_id: string;
}
export interface ItemRow {
  id: string;
  post_id: string;
  position: number;
  kind: PostItem['kind'];
  storage_path: string | null;
  file_name: string | null;
  file_size: number | null;
  mime: string | null;
  caption: string;
  duration_s: number | string | null;
  url: string | null;
  log_title: string | null;
  log_date: string | null;
  log_signers: string | null;
  log_rows: LogRow[] | null;
  poll_options: { id: string; text: string }[] | null;
}
export interface PollVoteRow {
  item_id: string;
  profile_id: string;
  option_id: string;
  voted_at: string;
}
export interface CommentRow {
  id: string;
  post_id: string;
  author_id: string;
  body: string;
  parent_id?: string | null;
  as_club_id?: string | null;
  created_at: string;
}
export interface ReactionRow {
  post_id: string;
  profile_id: string;
  kind: 'like' | 'boost';
  as_club_id?: string | null;
  created_at: string;
}
export interface CommentReactionRow {
  comment_id: string;
  profile_id: string;
  kind?: 'like' | 'boost' | null;
  created_at: string;
}
export interface ThreadRow {
  id: string;
  kind: 'dm' | 'room' | 'group';
  club_id: string | null;
  title: string | null;
  created_by: string;
  created_at: string;
}
export interface ParticipantRow {
  thread_id: string;
  profile_id: string;
  last_read_at: string;
}
export interface MessageRow {
  id: string;
  thread_id: string;
  author_id: string;
  body: string;
  share_post_id: string | null;
  created_at: string;
}
export interface AttachmentRow {
  id: string;
  message_id: string;
  storage_path: string;
  file_name: string;
  mime: string;
  file_size: number | null;
}
export interface TodoRow {
  id: string;
  club_id: string;
  title: string;
  due: string;
  done: boolean;
  done_at: string | null;
  created_by: string;
  created_at: string;
}
export interface SessionRow {
  id: string;
  club_id: string;
  what: string;
  when_text: string;
  note: string;
  created_by: string;
  created_at: string;
}
export interface SaveRow {
  post_id: string;
  profile_id: string;
  created_at: string;
}
export interface InviteRow {
  id: string;
  club_id: string;
  invited_profile_id: string | null;
  invited_email: string | null;
  invited_by: string | null;
  state: Invite['state'];
  created_at: string;
}
export interface JoinRequestRow {
  id: string;
  club_id: string;
  profile_id: string;
  note: string;
  state: JoinRequest['state'];
  created_at: string;
}

export interface Rows {
  me: string;
  profiles: ProfileRow[];
  clubs: ClubRow[];
  clubMembers: ClubMemberRow[];
  clubFollows: ClubFollowRow[];
  profileFollows: ProfileFollowRow[];
  posts: PostRow[];
  contributors: ContributorRow[];
  items: ItemRow[];
  pollVotes: PollVoteRow[];
  comments: CommentRow[];
  reactions: ReactionRow[];
  commentReactions: CommentReactionRow[];
  threads: ThreadRow[];
  participants: ParticipantRow[];
  messages: MessageRow[];
  attachments: AttachmentRow[];
  todos: TodoRow[];
  sessions: SessionRow[];
  saves: SaveRow[];
  invites: InviteRow[];
  joinRequests: JoinRequestRow[];
  /** everyone who follows me, for the notices */
  followers: ProfileFollowRow[];
  /** where the composer was pointed last time, kept on the device */
  postTo: ID | null;
}

/* ---------- rows → data ---------- */

function avatar(path: string | null): ID | undefined {
  return path ? fileRef(BUCKET.avatar, path) : undefined;
}

/* banners live in the avatars bucket: both are public, both are a picture of
   somebody rather than something posted to a club */
const banner = avatar;

export function toPerson(r: ProfileRow): Person {
  return {
    id: r.id,
    name: r.name || r.username,
    handle: handleOf(r.username),
    role: r.role || '',
    room: r.room || '',
    joined: joinedStamp(ms(r.created_at) || Date.now()),
    bio: r.bio || '',
    avatarId: avatar(r.avatar_path),
    bannerId: banner(r.banner_path),
    banner: r.banner || undefined,
  };
}

export function toClub(r: ClubRow, memberIds: ID[], adminIds: ID[] = []): Club {
  return {
    id: r.id,
    name: r.name,
    handle: r.handle ? `@${r.handle}` : undefined,
    where: r.where_when || '',
    avatarId: avatar(r.avatar_path),
    bannerId: banner(r.banner_path),
    banner: r.banner || undefined,
    memberIds,
    adminIds,
    general: !!r.general,
    createdAt: ms(r.created_at),
    createdBy: r.created_by || undefined,
  };
}

export function toItem(r: ItemRow, votes: PollVoteRow[]): PostItem {
  const it: PostItem = { id: r.id, kind: r.kind };
  if (r.storage_path) it.fileId = fileRef(BUCKET.post, r.storage_path);
  if (r.file_name) it.fileName = r.file_name;
  if (r.file_size != null) it.fileSize = Number(r.file_size);
  if (r.mime) it.mime = r.mime;
  if (r.caption) it.caption = r.caption;
  if (r.duration_s != null) it.duration = Number(r.duration_s);
  if (r.url) it.url = r.url;
  if (r.kind === 'log') {
    it.logTitle = r.log_title || '';
    it.logDate = r.log_date || '';
    it.logSigners = r.log_signers || '';
    it.logRows = (r.log_rows || []).map((x) => ({ id: String(x.id), k: x.k || '', v: x.v || '' }));
  }
  if (r.kind === 'poll') {
    it.pollOptions = (r.poll_options || []).map((o) => ({
      id: String(o.id),
      text: o.text || '',
      votes: votes.filter((v) => v.option_id === String(o.id)).map((v) => v.profile_id),
    }));
  }
  return it;
}

function group<T>(rows: T[], key: (r: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const r of rows) {
    const k = key(r);
    const list = out.get(k);
    if (list) list.push(r);
    else out.set(k, [r]);
  }
  return out;
}

export function toData(rows: Rows): Data {
  const me = rows.me;
  const people = rows.profiles.map(toPerson);

  const membersByClub = group(rows.clubMembers, (m) => m.club_id);
  const clubs = rows.clubs.map((c) => {
    const roster = (membersByClub.get(c.id) || []).sort((a, b) => ms(a.joined_at) - ms(b.joined_at));
    return toClub(
      c,
      roster.map((m) => m.profile_id),
      roster.filter((m) => m.club_role === 'admin').map((m) => m.profile_id),
    );
  });

  const contribByPost = group(rows.contributors, (x) => x.post_id);
  const itemsByPost = group(rows.items, (x) => x.post_id);
  const votesByItem = group(rows.pollVotes, (x) => x.item_id);
  const commentsByPost = group(rows.comments, (x) => x.post_id);
  const reactionsByPost = group(rows.reactions, (x) => x.post_id);
  const likesByComment = group(rows.commentReactions, (x) => x.comment_id);

  const posts: Post[] = [...rows.posts]
    .sort((a, b) => ms(b.created_at) - ms(a.created_at))
    .map((p) => {
      const others = (contribByPost.get(p.id) || [])
        .map((c) => c.profile_id)
        .filter((id) => id !== p.author_id);
      const reactions = reactionsByPost.get(p.id) || [];
      const comments: Comment[] = (commentsByPost.get(p.id) || [])
        .sort((a, b) => ms(a.created_at) - ms(b.created_at))
        .map((k) => ({
          id: k.id,
          personId: k.author_id,
          text: k.body,
          createdAt: ms(k.created_at),
          likes: (likesByComment.get(k.id) || [])
            .filter((x) => (x.kind || 'like') === 'like')
            .map((x) => x.profile_id),
          boosts: (likesByComment.get(k.id) || [])
            .filter((x) => x.kind === 'boost')
            .map((x) => x.profile_id),
          parentId: k.parent_id || undefined,
          asClubId: k.as_club_id || undefined,
        }));
      return {
        id: p.id,
        clubId: p.club_id,
        personIds: [p.author_id, ...others],
        text: p.body || '',
        items: (itemsByPost.get(p.id) || [])
          .sort((a, b) => a.position - b.position)
          .map((it) => toItem(it, votesByItem.get(it.id) || [])),
        createdAt: ms(p.created_at),
        likes: reactions.filter((r) => r.kind === 'like').map((r) => r.profile_id),
        boosts: reactions.filter((r) => r.kind === 'boost').map((r) => r.profile_id),
        /* a repost made as a club: who did it, and which club they did it as */
        boostedAs: Object.fromEntries(
          reactions
            .filter((r) => r.kind === 'boost' && r.as_club_id)
            .map((r) => [r.profile_id, r.as_club_id as string]),
        ),
        comments,
      };
    });

  const participantsByThread = group(rows.participants, (x) => x.thread_id);
  const messagesByThread = group(rows.messages, (x) => x.thread_id);
  const attachmentsByMessage = group(rows.attachments, (x) => x.message_id);

  const threads: Thread[] = rows.threads.map((t) => {
    const parts = participantsByThread.get(t.id) || [];
    const mine = parts.find((x) => x.profile_id === me);
    const other = parts.find((x) => x.profile_id !== me);
    const msgs: Message[] = (messagesByThread.get(t.id) || [])
      .sort((a, b) => ms(a.created_at) - ms(b.created_at))
      .map((m) => ({
        id: m.id,
        personId: m.author_id,
        text: m.body || '',
        createdAt: ms(m.created_at),
        media: (attachmentsByMessage.get(m.id) || []).map((a) => ({
          fileId: fileRef(BUCKET.dm, a.storage_path),
          name: a.file_name || 'file',
          mime: a.mime || '',
        })),
        sharePostId: m.share_post_id || undefined,
      }));
    return {
      id: t.id,
      kind: t.kind,
      personId: t.kind === 'dm' ? other?.profile_id : undefined,
      clubId: t.kind === 'room' ? t.club_id || undefined : undefined,
      title: t.title || undefined,
      memberIds: parts.map((x) => x.profile_id),
      msgs,
      readAt: ms(mine?.last_read_at),
    };
  });

  const todos: Todo[] = [...rows.todos]
    .sort((a, b) => ms(b.created_at) - ms(a.created_at))
    .map((t) => ({
      id: t.id,
      clubId: t.club_id,
      title: t.title,
      due: t.due || (t.done ? 'done' : 'no date yet'),
      done: t.done,
      createdAt: ms(t.created_at),
      doneAt: t.done_at ? ms(t.done_at) : undefined,
    }));

  const sessions: Session[] = [...rows.sessions]
    .sort((a, b) => ms(a.created_at) - ms(b.created_at))
    .map((s) => ({ id: s.id, clubId: s.club_id, when: s.when_text || '', what: s.what, note: s.note || '' }));

  const follows: ID[] = [
    ...rows.clubFollows.filter((f) => f.profile_id === me).map((f) => f.club_id),
    ...rows.profileFollows.filter((f) => f.follower_id === me).map((f) => f.followee_id),
  ];

  /* the whole graph, both tables flattened into the one shape a profile needs */
  const followEdges: Follow[] = [
    ...rows.clubFollows.map((f) => ({ followerId: f.profile_id, followeeId: f.club_id })),
    ...rows.profileFollows.map((f) => ({ followerId: f.follower_id, followeeId: f.followee_id })),
  ];

  const saved = [...rows.saves]
    .filter((s) => s.profile_id === me)
    .sort((a, b) => ms(b.created_at) - ms(a.created_at))
    .map((s) => s.post_id);

  /* The read policy already decided what arrives here: an invitation you were
     sent, or one sent by a club you are in. Both belong in Data — the first
     because you answer it, the second because the club page lists it. */
  const invites: Invite[] = [...rows.invites]
    .sort((a, b) => ms(b.created_at) - ms(a.created_at))
    .map((i) => ({
      id: i.id,
      clubId: i.club_id,
      personId: i.invited_profile_id || undefined,
      email: i.invited_email || undefined,
      invitedBy: i.invited_by || undefined,
      state: i.state,
      createdAt: ms(i.created_at),
    }));

  const joinRequests: JoinRequest[] = [...rows.joinRequests]
    .sort((a, b) => ms(b.created_at) - ms(a.created_at))
    .map((r) => ({
      id: r.id,
      clubId: r.club_id,
      personId: r.profile_id,
      note: r.note || '',
      state: r.state,
      createdAt: ms(r.created_at),
    }));

  const meRow = rows.profiles.find((p) => p.id === me);

  return {
    meId: meRow ? me : null,
    people,
    clubs,
    posts,
    threads,
    todos,
    sessions,
    followEdges,
    follows,
    saved,
    invites,
    joinRequests,
    notices: toNotices(rows, posts, clubs),
    noticesSeenAt: ms(meRow?.notices_seen_at),
    postTo: rows.postTo && clubs.some((c) => c.id === rows.postTo) ? rows.postTo : clubs.find((c) => c.memberIds.includes(me))?.id || null,
  };
}

/** what other people did to my posts and clubs, newest first */
export function toNotices(rows: Rows, posts: Post[], clubs: Club[]): Notice[] {
  const me = rows.me;
  const mine = new Map(posts.filter((p) => p.personIds.includes(me)).map((p) => [p.id, p]));
  const out: Notice[] = [];

  for (const r of rows.reactions) {
    if (r.profile_id === me) continue;
    const post = mine.get(r.post_id);
    if (!post) continue;
    out.push({
      id: `${r.kind}:${r.post_id}:${r.profile_id}`,
      kind: r.kind,
      personId: r.profile_id,
      postId: post.id,
      clubId: post.clubId,
      createdAt: ms(r.created_at),
    });
  }
  for (const k of rows.comments) {
    if (k.author_id === me) continue;
    const post = mine.get(k.post_id);
    if (!post) continue;
    out.push({
      id: `reply:${k.id}`,
      kind: 'reply',
      personId: k.author_id,
      postId: post.id,
      clubId: post.clubId,
      createdAt: ms(k.created_at),
    });
  }
  /**
   * Being mentioned. Nothing records a mention — it is the text — so this
   * reads the text, which is also why it works on posts written before the
   * feature existed. A post of your own that says your own name is not news.
   */
  const myHandle = rows.profiles.find((p) => p.id === me)?.username || '';
  if (myHandle) {
    for (const p of posts) {
      if (p.personIds.includes(me) || !mentionsHandle(p.text, myHandle)) continue;
      out.push({
        id: `mention:${p.id}`,
        kind: 'mention',
        personId: p.personIds[0],
        postId: p.id,
        clubId: p.clubId,
        createdAt: p.createdAt,
      });
    }
    const byId = new Map(posts.map((p) => [p.id, p]));
    for (const k of rows.comments) {
      if (k.author_id === me || !mentionsHandle(k.body || '', myHandle)) continue;
      const post = byId.get(k.post_id);
      /* a reply to your own post already told you; this is for the rest */
      if (!post || mine.has(post.id)) continue;
      out.push({
        id: `mention:${k.id}`,
        kind: 'mention',
        personId: k.author_id,
        postId: post.id,
        clubId: post.clubId,
        createdAt: ms(k.created_at),
      });
    }
  }

  const itemPost = new Map<string, Post>();
  for (const p of mine.values()) for (const it of p.items) itemPost.set(it.id, p);
  for (const v of rows.pollVotes) {
    if (v.profile_id === me) continue;
    const post = itemPost.get(v.item_id);
    if (!post) continue;
    out.push({
      id: `vote:${v.item_id}:${v.profile_id}`,
      kind: 'vote',
      personId: v.profile_id,
      postId: post.id,
      clubId: post.clubId,
      createdAt: ms(v.voted_at),
    });
  }
  for (const f of rows.followers) {
    if (f.followee_id !== me || f.follower_id === me) continue;
    out.push({
      id: `follow:${f.follower_id}`,
      kind: 'follow',
      personId: f.follower_id,
      createdAt: ms(f.created_at),
    });
  }
  for (const m of rows.clubMembers) {
    if (m.profile_id !== me || !m.added_by || m.added_by === me) continue;
    if (!clubs.some((c) => c.id === m.club_id)) continue;
    out.push({
      id: `member:${m.club_id}`,
      kind: 'member',
      personId: m.added_by,
      clubId: m.club_id,
      createdAt: ms(m.joined_at),
    });
  }

  /* An invitation waiting on you. The only notice with something to answer,
     which is why it carries the row id. */
  for (const i of rows.invites) {
    if (i.state !== 'pending' || i.invited_profile_id !== me) continue;
    out.push({
      id: `invite:${i.id}`,
      kind: 'invite',
      personId: i.invited_by || me,
      clubId: i.club_id,
      refId: i.id,
      createdAt: ms(i.created_at),
    });
  }

  /* Somebody asking to join a club you are in. The read policy means a request
     only reaches you if you are a member, so anything here is yours to answer. */
  const mineToAnswer = new Set(
    clubs.filter((c) => c.memberIds.includes(me)).map((c) => c.id),
  );
  for (const r of rows.joinRequests) {
    if (r.state !== 'pending' || r.profile_id === me) continue;
    if (!mineToAnswer.has(r.club_id)) continue;
    out.push({
      id: `request:${r.id}`,
      kind: 'request',
      personId: r.profile_id,
      clubId: r.club_id,
      refId: r.id,
      createdAt: ms(r.created_at),
    });
  }

  return out.sort((a, b) => b.createdAt - a.createdAt).slice(0, 200);
}

/* ---------- data → rows, for the writes ---------- */

export function itemRows(post: Post): Omit<ItemRow, 'created_at'>[] {
  return post.items.map((it, i) => ({
    id: it.id,
    post_id: post.id,
    position: i,
    kind: it.kind,
    storage_path: storagePath(it.fileId),
    file_name: it.fileName ?? null,
    file_size: it.fileSize ?? null,
    mime: it.mime ?? null,
    caption: it.caption || '',
    duration_s: it.duration ?? null,
    url: it.url ?? null,
    log_title: it.logTitle ?? null,
    log_date: it.logDate ?? null,
    log_signers: it.logSigners ?? null,
    log_rows: it.kind === 'log' ? (it.logRows || []).map((r) => ({ id: r.id, k: r.k, v: r.v })) : [],
    poll_options: it.kind === 'poll' ? (it.pollOptions || []).map((o) => ({ id: o.id, text: o.text })) : [],
  }));
}
