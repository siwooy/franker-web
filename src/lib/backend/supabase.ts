import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import { EMPTY_DATA, type Data, type ID, type Post } from '@/data/types';
import { clearBlobs, getBlob, saveBlobAs } from '../blobstore';
import { uid } from '../format';
import { thumbOf } from '../variants';
import { forgetMedia } from '../mediaCache';
import { clearData, exportData, hasLocalData, loadData } from '../storage';
import {
  BUCKET,
  fileRef,
  iso,
  itemRows,
  parseFileRef,
  storagePath,
  toData,
  type AttachmentRow,
  type ClubFollowRow,
  type ClubMemberRow,
  type ClubRow,
  type CommentReactionRow,
  type CommentRow,
  type ContributorRow,
  type ItemRow,
  type MessageRow,
  type ParticipantRow,
  type PollVoteRow,
  type PostRow,
  type ProfileFollowRow,
  type ProfileRow,
  type ReactionRow,
  type Rows,
  type InviteRow,
  type JoinRequestRow,
  type SaveRow,
  type SessionRow,
  type ThreadRow,
  type TodoRow,
} from './map';
import type { Backend, FilePurpose, FileStore, ImportSummary, Writes } from './types';

const POST_TO_KEY = 'franker.postTo';
/* How long a signed url lasts. A post's pictures are readable by anyone
   (0007), so a week costs nothing, and it means a reload finds every url it
   needs already in hand instead of asking for each one again. A chat's
   attachments keep the hour. */
const SIGN_FOR: Record<string, number> = { media: 7 * 86400, 'dm-media': 3600 };
const signFor = (bucket: string) => SIGN_FOR[bucket] ?? 3600;
/** signed urls for post pictures, kept across reloads */
const SIGNED_KEY = 'franker.signed.v1';
/** whether the post bucket answers plain public urls (migration 0018), and since when */
const PUBLIC_KEY = 'franker.mediaPublic.v1';
/** a picture's path never changes — a new one gets a new name — so it can be cached forever */
const IMMUTABLE = '31536000';
/** PostgREST hands back at most this many rows per request */
const PAGE = 1000;

/**
 * The Supabase stack in infra/. Reading is school-wide, writing is scoped by
 * the policies in infra/migrations — everything here runs as the signed-in
 * account, so a query the policies refuse comes back as an error rather than
 * as somebody else's data.
 */
export function createSupabaseBackend(url: string, anonKey: string): Backend {
  const sb: SupabaseClient = createClient(url, anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });

  let me: string | null = null;
  let mail: string | null = null;
  const listeners = new Set<(data: Data) => void>();
  let channel: RealtimeChannel | null = null;
  let reloadTimer = 0;
  let loading: Promise<Data> | null = null;

  const need = (): string => {
    if (!me) throw new Error('not signed in');
    return me;
  };

  /* ---------- reading ---------- */

  async function all<T>(table: string, select = '*', shape?: (q: any) => any): Promise<T[]> {
    const out: T[] = [];
    for (let from = 0; ; from += PAGE) {
      let q = sb.from(table).select(select).range(from, from + PAGE - 1);
      if (shape) q = shape(q);
      const { data, error } = await q;
      if (error) throw new Error(`${table}: ${error.message}`);
      const rows = (data || []) as T[];
      out.push(...rows);
      if (rows.length < PAGE) return out;
    }
  }

  /**
   * Every row this account is allowed to see. `uidNow` is null for a visitor
   * who has not signed in.
   *
   * 0007 lets anon read the school's own tables — clubs, posts, who is in
   * what, replies, votes and what is coming up. It does not let anon read
   * anything belonging to one person or one thread, so those reads are not
   * attempted at all rather than issued and refused: `mine` skips them and
   * leaves the array empty. Every screen that needs them is locked signed
   * out anyway (see `isLocked` in lib/derive).
   */
  async function loadRows(uidNow: string | null): Promise<Rows> {
    const uid = uidNow; // const, so it narrows inside the closures below
    const mine = <T>(read: (id: string) => Promise<T[]>): Promise<T[]> =>
      uid ? read(uid) : Promise.resolve([]);

    const [
      profiles,
      clubs,
      clubMembers,
      clubFollows,
      profileFollows,
      posts,
      contributors,
      items,
      pollVotes,
      comments,
      reactions,
      commentReactions,
      threads,
      participants,
      messages,
      attachments,
      todos,
      sessions,
      saves,
      invites,
      joinRequests,
    ] = await Promise.all([
      all<ProfileRow>('profiles'),
      all<ClubRow>('clubs'),
      all<ClubMemberRow>('club_members'),
      /* the whole follow graph, not just yours: a profile shows who follows
         it, and 0011 is what makes these two readable by anybody */
      all<ClubFollowRow>('club_follows'),
      all<ProfileFollowRow>('profile_follows'),
      all<PostRow>('posts', '*', (q) => q.order('created_at', { ascending: false })),
      all<ContributorRow>('post_contributors'),
      all<ItemRow>('post_items'),
      all<PollVoteRow>('poll_votes'),
      all<CommentRow>('comments'),
      all<ReactionRow>('post_reactions'),
      all<CommentReactionRow>('comment_reactions'),
      mine(() => all<ThreadRow>('threads')),
      mine(() => all<ParticipantRow>('thread_participants')),
      mine(() => all<MessageRow>('messages')),
      mine(() => all<AttachmentRow>('message_attachments')),
      mine(() => all<TodoRow>('todos')),
      all<SessionRow>('sessions'),
      mine((id) => all<SaveRow>('post_saves', '*', (q) => q.eq('profile_id', id))),
      // No filter on either: the read policies already narrow these to yours
      // and your clubs', and asking for more would only be refused.
      mine(() => all<InviteRow>('club_invites')),
      mine(() => all<JoinRequestRow>('club_join_requests')),
    ]);
    let postTo: ID | null = null;
    try {
      postTo = localStorage.getItem(POST_TO_KEY);
    } catch {
      /* fine */
    }
    return {
      /* toData resolves this against `profiles`; an empty string matches
         nothing, which is exactly how a visitor gets `meId: null` */
      me: uid || '',
      profiles,
      clubs,
      clubMembers,
      clubFollows,
      profileFollows,
      /* the notices read this as "who followed me"; it is the same rows */
      followers: profileFollows,
      posts,
      contributors,
      items,
      pollVotes,
      comments,
      reactions,
      commentReactions,
      threads,
      participants,
      messages,
      attachments,
      todos,
      sessions,
      saves,
      invites,
      joinRequests,
      postTo,
    };
  }

  /**
   * Everything, as Data; one load at a time, the rest share it.
   *
   * There is no signed-out shortcut here any more. A visitor reads the
   * school's tables the same way a member does — 0007 decides what comes
   * back — so looking around works before there is an account, which is
   * what the front of this app has always claimed.
   */
  function load(): Promise<Data> {
    if (!loading) {
      const who = me;
      loading = loadRows(who)
        .then((rows) => (me === who ? toData(rows) : EMPTY_DATA))
        .finally(() => {
          loading = null;
        });
    }
    return loading;
  }

  function tell(data: Data) {
    listeners.forEach((cb) => cb(data));
  }

  async function refresh() {
    tell(await load());
  }

  /* Any change on any published table means "read again", coalesced, rather
     than a hand-written patch per table. A school's worth of rows reloads in
     well under a second and the result is always the server's truth. */
  function scheduleReload() {
    window.clearTimeout(reloadTimer);
    reloadTimer = window.setTimeout(() => {
      refresh().catch(() => undefined);
    }, 400);
  }

  function listen() {
    if (channel) return;
    channel = sb
      .channel('franker-changes')
      .on('postgres_changes', { event: '*', schema: 'public' }, scheduleReload)
      .subscribe();
  }

  async function becomeSignedIn(id: string, email: string | null) {
    me = id;
    mail = email;
    listen();
    await refresh();
  }

  /* Signing out is not the same as seeing nothing. The account's own rows go
     — follows, saves, threads, todos — and what is left is what any visitor
     may read. The realtime channel stays up for the same reason: the school
     keeps moving whether or not you are signed in. */
  function becomeSignedOut() {
    me = null;
    mail = null;
    signed.clear();
    try {
      localStorage.removeItem(SIGNED_KEY);
    } catch {
      /* nothing kept */
    }
    forgetMedia();
    listen();
    refresh().catch(() => tell(EMPTY_DATA));
  }

  sb.auth.onAuthStateChange((event, session) => {
    /* supabase-js asks that nothing here awaits one of its own calls */
    window.setTimeout(() => {
      if (event === 'SIGNED_OUT') becomeSignedOut();
      else if (event === 'SIGNED_IN' && session?.user && session.user.id !== me) {
        becomeSignedIn(session.user.id, session.user.email || null).catch(() => undefined);
      } else if (event === 'USER_UPDATED' && session?.user) {
        mail = session.user.email || null;
      }
    }, 0);
  });

  /* ---------- files ---------- */

  /* A url for every picture on screen. Signing one used to be a round trip
     per picture, made again on every reload; now the requests made in the
     same moment go as one, and post pictures' urls are kept for their week. */
  const signed = new Map<ID, { url: string; until: number }>();
  const signing = new Map<ID, Promise<string | null>>();
  try {
    const kept = JSON.parse(localStorage.getItem(SIGNED_KEY) || '[]') as [ID, { url: string; until: number }][];
    for (const [id, v] of kept) if (v && v.until > Date.now()) signed.set(id, v);
  } catch {
    /* nothing usable kept */
  }
  let saving = 0;
  function keepSigned() {
    window.clearTimeout(saving);
    saving = window.setTimeout(() => {
      try {
        /* only the post bucket's: a chat's urls are not left lying around */
        const rows = [...signed].filter(([id]) => id.startsWith(BUCKET.post + '/')).slice(-800);
        localStorage.setItem(SIGNED_KEY, JSON.stringify(rows));
      } catch {
        /* quota — they are only a head start */
      }
    }, 500);
  }

  /* If the post bucket has been made public (0018), its pictures need no
     signing at all, and their urls are the same for everyone, every time —
     which is what lets the storage CDN and the browser cache them. Asked once
     and remembered for a few hours, so the code runs the same before and
     after the migration. */
  let mediaPublic: boolean | null = null;
  try {
    const was = JSON.parse(localStorage.getItem(PUBLIC_KEY) || 'null') as { v: boolean; at: number } | null;
    if (was && Date.now() - was.at < 6 * 3600 * 1000) mediaPublic = was.v;
  } catch {
    /* ask again */
  }
  let probing: Promise<void> | null = null;
  function probePublic(path: string): Promise<void> {
    if (!probing) {
      probing = fetch(publicUrl(BUCKET.post, path), { method: 'HEAD' })
        .then((r) => {
          mediaPublic = r.ok;
        })
        .catch(() => {
          mediaPublic = false;
        })
        .then(() => {
          try {
            localStorage.setItem(PUBLIC_KEY, JSON.stringify({ v: mediaPublic, at: Date.now() }));
          } catch {
            /* ask again next time */
          }
        });
    }
    return probing;
  }

  function publicUrl(bucket: string, path: string): string {
    return sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  }

  function urlSync(id: ID): string | null {
    const ref = parseFileRef(id);
    if (!ref) return null;
    if (ref.bucket === BUCKET.avatar) return publicUrl(ref.bucket, ref.path);
    if (ref.bucket === BUCKET.post && mediaPublic) return publicUrl(ref.bucket, ref.path);
    const hit = signed.get(id);
    return hit && hit.until > Date.now() ? hit.url : null;
  }

  /* every url asked for in the same frame is signed in one request per bucket */
  const queue = new Map<string, Map<string, ((url: string | null) => void)[]>>();
  let flushing = 0;
  function flush() {
    flushing = 0;
    const jobs = [...queue];
    queue.clear();
    for (const [bucket, byPath] of jobs) {
      const paths = [...byPath.keys()];
      for (let i = 0; i < paths.length; i += 100) {
        const chunk = paths.slice(i, i + 100);
        const answer = (got: Map<string, string | null>) => {
          for (const path of chunk) for (const done of byPath.get(path) || []) done(got.get(path) ?? null);
        };
        sb.storage
          .from(bucket)
          .createSignedUrls(chunk, signFor(bucket))
          .then(({ data }) => answer(new Map((data || []).map((d) => [d.path || '', d.error ? null : d.signedUrl]))))
          .catch(() => answer(new Map()));
      }
    }
  }
  function sign(bucket: string, path: string): Promise<string | null> {
    return new Promise((resolve) => {
      let byPath = queue.get(bucket);
      if (!byPath) queue.set(bucket, (byPath = new Map()));
      const list = byPath.get(path) || [];
      list.push(resolve);
      byPath.set(path, list);
      if (!flushing) flushing = window.setTimeout(flush, 16);
    });
  }

  async function fileUrl(id: ID): Promise<string | null> {
    const ref = parseFileRef(id);
    if (!ref) return null;
    if (ref.bucket === BUCKET.post && mediaPublic === null) await probePublic(ref.path);
    const ready = urlSync(id);
    if (ready) return ready;
    let inflight = signing.get(id);
    if (!inflight) {
      inflight = sign(ref.bucket, ref.path)
        .then((url) => {
          if (!url) return null;
          /* handed out again until four fifths of the way through its life */
          signed.set(id, { url, until: Date.now() + signFor(ref.bucket) * 800 });
          keepSigned();
          return url;
        })
        .finally(() => signing.delete(id));
      signing.set(id, inflight);
    }
    return inflight;
  }

  function extOf(blob: Blob): string {
    const name = (blob as File).name || '';
    const fromName = name.includes('.') ? name.split('.').pop() || '' : '';
    if (fromName) return fromName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'bin';
    const sub = (blob.type.split('/')[1] || '').replace(/[^a-z0-9]/gi, '');
    return sub ? sub.toLowerCase() : 'bin';
  }

  async function upload(bucket: string, path: string, blob: Blob) {
    const { error } = await sb.storage.from(bucket).upload(path, blob, {
      contentType: blob.type || 'application/octet-stream',
      cacheControl: IMMUTABLE,
      upsert: false,
    });
    if (error) throw new Error(error.message);
  }

  async function putFile(blob: Blob, purpose: FilePurpose): Promise<ID> {
    const owner = need();
    const bucket = BUCKET[purpose];
    /* "<auth.uid()>/<uuid>.<ext>" — the first segment is what every write
       policy checks; flattening it is what makes the upload fail */
    const path = `${owner}/${uid()}.${extOf(blob)}`;
    await upload(bucket, path, blob);
    return fileRef(bucket, path);
  }

  /* a photo and its feed copy: "<uid>/<uuid>_t.<ext>" beside "<uid>/<uuid>_thumb" */
  async function putPicture(full: Blob, thumb: Blob | null, purpose: FilePurpose): Promise<ID> {
    if (!thumb) return putFile(full, purpose);
    const owner = need();
    const bucket = BUCKET[purpose];
    const stem = `${owner}/${uid()}`;
    const path = `${stem}_t.${extOf(full)}`;
    await Promise.all([upload(bucket, path, full), upload(bucket, `${stem}_thumb`, thumb)]);
    return fileRef(bucket, path);
  }

  const files: FileStore = {
    put: putFile,
    putPicture,
    url: fileUrl,
    urlSync,
    remove: async (id) => {
      const ref = parseFileRef(id);
      if (!ref) return;
      signed.delete(id);
      const thumb = storagePath(thumbOf(id) || undefined);
      await sb.storage.from(ref.bucket).remove(thumb ? [ref.path, thumb] : [ref.path]);
    },
    blob: async (id) => {
      const ref = parseFileRef(id);
      if (!ref) return undefined;
      const { data } = await sb.storage.from(ref.bucket).download(ref.path);
      return data || undefined;
    },
    download: async (id, name) => {
      const blob = await files.blob(id);
      if (!blob) return false;
      saveBlobAs(blob, name);
      return true;
    },
  };

  /* ---------- writing ---------- */

  async function run(label: string, p: PromiseLike<{ error: { message: string } | null }>) {
    const { error } = await p;
    if (error) throw new Error(`${label}: ${error.message}`);
  }

  /* A definer function raises with a sentence meant for the person who tripped
     it — "they are already in this club" — so unlike `run` this does not prefix
     the label onto something already readable. */
  async function rpc(label: string, name: string, args: Record<string, unknown>) {
    const { data, error } = await sb.rpc(name, args);
    if (error) throw new Error(error.message || `${label} failed`);
    return data;
  }

  const write: Writes = {
    saveProfile: async (person, patch) => {
      const id = need();
      const row: Partial<ProfileRow> = {};
      if (patch.name !== undefined) row.name = patch.name;
      if (patch.role !== undefined) row.role = patch.role;
      if (patch.room !== undefined) row.room = patch.room;
      if (patch.bio !== undefined) row.bio = patch.bio;
      if ('avatarId' in patch) row.avatar_path = storagePath(patch.avatarId);
      if ('bannerId' in patch) row.banner_path = storagePath(patch.bannerId);
      if ('banner' in patch) row.banner = patch.banner ?? null;
      if (Object.keys(row).length) await run('profile', sb.from('profiles').update(row).eq('id', id));
      void person;
    },
    createClub: async (club) => {
      const id = need();
      await run(
        'club',
        sb.from('clubs').insert({
          id: club.id,
          name: club.name,
          handle: (club.handle || '').replace(/^@/, '') || null,
          where_when: club.where,
          avatar_path: storagePath(club.avatarId),
          created_by: id,
        }),
      );
      await run(
        'follow',
        sb.from('club_follows').upsert({ profile_id: id, club_id: club.id }, { ignoreDuplicates: true }),
      );
    },
    updateClub: async (id, patch) => {
      const row: Partial<ClubRow> = {};
      if (patch.name !== undefined) row.name = patch.name;
      if (patch.where !== undefined) row.where_when = patch.where;
      if (patch.handle !== undefined) row.handle = (patch.handle || '').replace(/^@/, '') || null;
      if ('avatarId' in patch) row.avatar_path = storagePath(patch.avatarId);
      if ('bannerId' in patch) row.banner_path = storagePath(patch.bannerId);
      if ('banner' in patch) row.banner = patch.banner ?? null;
      if (Object.keys(row).length) await run('club', sb.from('clubs').update(row).eq('id', id));
    },
    deleteClub: async (id) => run('club', sb.from('clubs').delete().eq('id', id)),
    /* There is no direct path onto a roster on a server — 0006 revoked the
       insert. This is the local backend's "write a name on the list", and
       reaching it here means a screen offered it in the wrong mode. */
    addMember: async () => {
      throw new Error('joining a club goes through an invitation');
    },
    removeMember: async (clubId, personId) =>
      run('member', sb.from('club_members').delete().match({ club_id: clubId, profile_id: personId })),
    /* 0012 decides whether this is allowed; the error it raises for the last
       admin is written to be read, so it goes straight to the toast */
    setClubAdmin: async (clubId, personId, on) =>
      run(
        'member',
        sb
          .from('club_members')
          .update({ club_role: on ? 'admin' : 'member' })
          .match({ club_id: clubId, profile_id: personId }),
      ),

    /* The doorway. Every one of these is a security definer function, and the
       error it raises is written to be read by a person, so it goes straight
       into the toast. The room a new member joins is handled in the same
       transaction on the server — see 0006. */
    inviteToClub: async (invite) => {
      await rpc('invite', 'invite_to_club', {
        target_club: invite.clubId,
        target_profile: invite.personId ?? null,
        target_email: invite.email ?? null,
        new_id: invite.id,
      });
    },
    answerInvite: async (inviteId, accept) => {
      await rpc(
        accept ? 'join' : 'invite',
        accept ? 'accept_club_invite' : 'decline_club_invite',
        { invite_id: inviteId },
      );
    },
    revokeInvite: async (inviteId) => {
      await rpc('invite', 'revoke_club_invite', { invite_id: inviteId });
    },
    requestToJoin: async (request) => {
      await rpc('request', 'request_to_join', {
        target_club: request.clubId,
        note: request.note,
        new_id: request.id,
      });
    },
    answerRequest: async (request, approve) => {
      await rpc(
        'request',
        approve ? 'approve_join_request' : 'decline_join_request',
        { request_id: request.id },
      );
    },
    setFollow: async (id, isClub, on) => {
      const meNow = need();
      if (isClub) {
        if (on)
          await run(
            'follow',
            sb.from('club_follows').upsert({ profile_id: meNow, club_id: id }, { ignoreDuplicates: true }),
          );
        else await run('follow', sb.from('club_follows').delete().match({ profile_id: meNow, club_id: id }));
      } else if (on) {
        await run(
          'follow',
          sb
            .from('profile_follows')
            .upsert({ follower_id: meNow, followee_id: id }, { ignoreDuplicates: true }),
        );
      } else {
        await run(
          'follow',
          sb.from('profile_follows').delete().match({ follower_id: meNow, followee_id: id }),
        );
      }
    },
    publish: async (post) => {
      const meNow = need();
      await run(
        'post',
        sb.from('posts').insert({
          id: post.id,
          club_id: post.clubId,
          author_id: meNow,
          body: post.text,
          created_at: iso(post.createdAt),
        }),
      );
      const people = [...new Set([meNow, ...post.personIds])];
      await run(
        'contributors',
        sb.from('post_contributors').upsert(
          people.map((profile_id) => ({ post_id: post.id, profile_id })),
          { ignoreDuplicates: true },
        ),
      );
      if (post.items.length) await run('attachments', sb.from('post_items').insert(itemRows(post)));
    },
    deletePost: async (post) => {
      await run('post', sb.from('posts').delete().eq('id', post.id));
      /* each picture, and its feed copy where it has one */
      const paths = post.items
        .flatMap((it) => [storagePath(it.fileId), storagePath(thumbOf(it.fileId) || undefined)])
        .filter((p): p is string => !!p);
      if (paths.length) await sb.storage.from(BUCKET.post).remove(paths);
    },
    setReaction: async (postId, kind, on, asClubId) => {
      const meNow = need();
      if (on)
        await run(
          'reaction',
          sb.from('post_reactions').upsert(
            { post_id: postId, profile_id: meNow, kind, as_club_id: asClubId || null },
            { onConflict: 'post_id,profile_id,kind' },
          ),
        );
      else
        await run(
          'reaction',
          sb.from('post_reactions').delete().match({ post_id: postId, profile_id: meNow, kind }),
        );
    },
    addComment: async (postId, comment) => {
      const meNow = need();
      await run(
        'reply',
        sb.from('comments').insert({
          id: comment.id,
          post_id: postId,
          author_id: meNow,
          body: comment.text,
          parent_id: comment.parentId || null,
          as_club_id: comment.asClubId || null,
          created_at: iso(comment.createdAt),
        }),
      );
    },
    setCommentReaction: async (commentId, kind, on) => {
      const meNow = need();
      if (on)
        await run(
          'reaction',
          sb
            .from('comment_reactions')
            .upsert({ comment_id: commentId, profile_id: meNow, kind }, { onConflict: 'comment_id,profile_id,kind' }),
        );
      else
        await run(
          'reaction',
          sb.from('comment_reactions').delete().match({ comment_id: commentId, profile_id: meNow, kind }),
        );
    },
    deleteComment: async (commentId) => {
      need();
      await run('comment', sb.from('comments').delete().eq('id', commentId));
    },
    vote: async (itemId, optionId) => {
      const meNow = need();
      if (optionId)
        await run(
          'vote',
          sb
            .from('poll_votes')
            .upsert({ item_id: itemId, profile_id: meNow, option_id: optionId }, { onConflict: 'item_id,profile_id' }),
        );
      else await run('vote', sb.from('poll_votes').delete().match({ item_id: itemId, profile_id: meNow }));
    },
    createThread: async (thread, participantIds) => {
      const meNow = need();
      const { data, error } = await sb.rpc('start_thread', {
        want_id: thread.id,
        want_kind: thread.kind,
        want_club: thread.kind === 'room' ? thread.clubId : null,
        want_title: thread.kind === 'group' ? thread.title || null : null,
        others: [...new Set(participantIds.filter((p) => p && p !== meNow))],
      });
      if (error) throw new Error(error.message);
      return (data as ID) || thread.id;
    },
    renameThread: async (threadId, title) => {
      need();
      await run('chat', sb.from('threads').update({ title }).eq('id', threadId));
    },
    sendMessage: async (threadId, message) => {
      const meNow = need();
      await run(
        'message',
        sb.from('messages').insert({
          id: message.id,
          thread_id: threadId,
          author_id: meNow,
          body: message.text,
          share_post_id: message.sharePostId || null,
          created_at: iso(message.createdAt),
        }),
      );
      if (message.media.length) {
        await run(
          'attachment',
          sb.from('message_attachments').insert(
            message.media.map((m) => ({
              message_id: message.id,
              storage_path: storagePath(m.fileId) || '',
              file_name: m.name,
              mime: m.mime,
            })),
          ),
        );
      }
      await write.markRead(threadId, message.createdAt);
    },
    markRead: async (threadId, at) => {
      const meNow = need();
      await run(
        'read',
        sb
          .from('thread_participants')
          .update({ last_read_at: iso(at) })
          .match({ thread_id: threadId, profile_id: meNow }),
      );
    },
    addTodo: async (todo) => {
      const meNow = need();
      await run(
        'todo',
        sb.from('todos').insert({
          id: todo.id,
          club_id: todo.clubId,
          title: todo.title,
          due: todo.due,
          created_by: meNow,
          created_at: iso(todo.createdAt),
        }),
      );
    },
    setTodoDone: async (id, done, at) =>
      run(
        'todo',
        sb
          .from('todos')
          .update({ done, done_at: done ? iso(at) : null, due: done ? 'done just now' : 'no date yet' })
          .eq('id', id),
      ),
    removeTodo: async (id) => run('todo', sb.from('todos').delete().eq('id', id)),
    addSession: async (s) => {
      const meNow = need();
      await run(
        'session',
        sb.from('sessions').insert({
          id: s.id,
          club_id: s.clubId,
          what: s.what,
          when_text: s.when,
          note: s.note,
          created_by: meNow,
        }),
      );
    },
    removeSession: async (id) => run('session', sb.from('sessions').delete().eq('id', id)),
    setSaved: async (postId, on) => {
      const meNow = need();
      if (on)
        await run(
          'save',
          sb.from('post_saves').upsert({ post_id: postId, profile_id: meNow }, { ignoreDuplicates: true }),
        );
      else await run('save', sb.from('post_saves').delete().match({ post_id: postId, profile_id: meNow }));
    },
    markNoticesSeen: async (at) => {
      const meNow = need();
      await run('seen', sb.from('profiles').update({ notices_seen_at: iso(at) }).eq('id', meNow));
    },
  };

  /* ---------- the one-time import from this device ---------- */

  async function importLocal(): Promise<ImportSummary> {
    const meNow = need();
    const local = loadData();
    const summary: ImportSummary = { clubs: 0, posts: 0, todos: 0, sessions: 0, files: 0, skipped: [] };
    const clubIds = new Map<ID, ID>();

    const others = local.people.filter((p) => p.id !== local.meId).length;
    if (others) summary.skipped.push(`${others} roster ${others === 1 ? 'name' : 'names'} — on a server members are accounts`);
    if (local.threads.length) summary.skipped.push('messages — they were to names, not accounts');

    for (const club of local.clubs) {
      const id = uid();
      clubIds.set(club.id, id);
      let avatarId: ID | undefined;
      if (club.avatarId) {
        const blob = await getBlob(club.avatarId);
        if (blob) {
          avatarId = await putFile(blob, 'avatar');
          summary.files += 1;
        }
      }
      await write.createClub({ ...club, id, avatarId, memberIds: [meNow] });
      summary.clubs += 1;
    }

    for (const post of [...local.posts].reverse()) {
      const clubId = clubIds.get(post.clubId);
      if (!clubId) continue;
      const items = [];
      for (const it of post.items) {
        const copy = { ...it, id: uid() };
        if (it.fileId) {
          const blob = await getBlob(it.fileId);
          if (!blob) continue;
          copy.fileId = await putFile(blob, 'post');
          summary.files += 1;
        }
        if (copy.pollOptions) copy.pollOptions = copy.pollOptions.map((o) => ({ ...o, votes: [] }));
        items.push(copy);
      }
      const fresh: Post = {
        ...post,
        id: uid(),
        clubId,
        personIds: [meNow],
        items,
        likes: [],
        boosts: [],
        comments: [],
      };
      await write.publish(fresh);
      summary.posts += 1;
    }

    for (const t of local.todos) {
      const clubId = clubIds.get(t.clubId);
      if (!clubId) continue;
      const id = uid();
      await write.addTodo({ ...t, id, clubId });
      if (t.done) await write.setTodoDone(id, true, t.doneAt || Date.now());
      summary.todos += 1;
    }

    for (const s of local.sessions) {
      const clubId = clubIds.get(s.clubId);
      if (!clubId) continue;
      await write.addSession({ ...s, id: uid(), clubId });
      summary.sessions += 1;
    }

    clearData();
    await clearBlobs().catch(() => undefined);
    await refresh();
    return summary;
  }

  /* ---------- the backend ---------- */

  return {
    mode: 'server',
    files,
    write,

    boot: async () => {
      const { data } = await sb.auth.getSession();
      const user = data.session?.user;
      me = user?.id ?? null;
      mail = user?.email ?? null;
      /* listening signed out too: a visitor watching the feed sees a new post
         arrive without a refresh, the same as everybody else */
      listen();
      return load();
    },
    onData: (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    refresh,
    persist: (data) => {
      try {
        if (data.postTo) localStorage.setItem(POST_TO_KEY, data.postTo);
        else localStorage.removeItem(POST_TO_KEY);
      } catch {
        /* fine */
      }
    },

    signUp: async ({ email, password, username, name, role, avatarId }) => {
      const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: { data: { username, name } },
      });
      if (error) throw new Error(error.message);
      if (!data.session || !data.user) return { needsEmailConfirmation: true };
      me = data.user.id;
      mail = data.user.email || null;
      if (role || avatarId) {
        await run(
          'profile',
          sb.from('profiles').update({ role, avatar_path: storagePath(avatarId) }).eq('id', me),
        );
      }
      listen();
      await refresh();
      return { needsEmailConfirmation: false };
    },
    signIn: async (email, password) => {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
      if (data.user) await becomeSignedIn(data.user.id, data.user.email || null);
    },
    signOut: async () => {
      await sb.auth.signOut();
      becomeSignedOut();
    },
    usernameAvailable: async (username) => {
      const { data, error } = await sb.rpc('username_available', { candidate: username });
      if (error) throw new Error(error.message);
      return !!data;
    },
    setUsername: async (username) => {
      const { error } = await sb.rpc('set_username', { candidate: username });
      if (error) throw new Error(error.message);
      await refresh();
    },
    changePassword: async (password) => {
      const { error } = await sb.auth.updateUser({ password });
      if (error) throw new Error(error.message);
    },
    email: () => mail,

    exportAll: (data) => exportData(data),
    resetAll: async () => {
      await sb.auth.signOut().catch(() => undefined);
      becomeSignedOut();
      clearData();
      await clearBlobs().catch(() => undefined);
    },

    importLocal,
    hasLocalData: () => hasLocalData(),
  };
}
