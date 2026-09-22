import type { Data, ID, Invite, JoinRequest, Screen } from '@/data/types';
import {
  clubById,
  flat,
  followedClubs,
  isUnread,
  me,
  nameOf,
  postsOf,
  savedPosts,
  unseenNotices,
  type UiState,
} from '@/state/store';
import { plural } from './format';

/**
 * The screens that are a person's rather than the school's. Signed out they
 * hold nothing and never will, so the router hands them to `SignedOut`, the
 * rail draws them quiet, and the header drops its subtitle — every one of
 * those subtitles ("nothing unread", "nothing saved yet") is a statement
 * about somebody who does not exist yet.
 *
 * feed, explore, clubs and gallery are deliberately not here: they are the
 * school's, and what they show signed out is a matter for their own empty
 * states rather than a locked door.
 */
export const PERSONAL: ReadonlySet<Screen> = new Set<Screen>([
  'messages',
  'notifications',
  'saved',
  'todo',
  'logs',
  'files',
  'settings',
]);

/** whether this screen is one of a person's and there is no person yet */
export function isLocked(d: Data, screen: Screen): boolean {
  return !d.meId && PERSONAL.has(screen);
}

export function unreadTotal(d: Data): number {
  return d.threads.filter((t) => isUnread(d, t)).length;
}

export function openTodoCount(d: Data): number {
  return d.todos.filter((t) => !t.done).length;
}

export function unseenCount(d: Data): number {
  return unseenNotices(d).length;
}

/* ---------- getting into a club ---------- */

export function isMemberOf(d: Data, clubId: ID): boolean {
  return !!d.meId && !!clubById(d, clubId)?.memberIds.includes(d.meId);
}

/**
 * Whether you administer this club. Taking somebody off a roster is the one
 * thing a member cannot do to another member — before 0012 any of twenty
 * people could remove the other nineteen, and nobody had to agree.
 *
 * On this device there is nobody else, so everything is yours.
 */
export function isAdminOf(d: Data, clubId: ID): boolean {
  const club = clubById(d, clubId);
  if (!club || !d.meId) return false;
  /* the school has no administrator on purpose, and the server agrees */
  if (club.general) return false;
  /* a club made before 0012 has no admin list; its creator still counts */
  if (!club.adminIds.length) return club.createdBy === d.meId || !club.createdBy;
  return club.adminIds.includes(d.meId);
}

/** an open invitation addressed to you for this club */
export function inviteFor(d: Data, clubId: ID): Invite | undefined {
  return d.invites.find(
    (i) => i.state === 'pending' && i.clubId === clubId && i.personId === d.meId,
  );
}

/** every open invitation waiting on you, newest first */
export function invitesForMe(d: Data): Invite[] {
  return d.invites.filter((i) => i.state === 'pending' && i.personId === d.meId);
}

/** what a club has sent that nobody has answered — the club page lists these */
export function pendingInvitesOf(d: Data, clubId: ID): Invite[] {
  return d.invites.filter(
    (i) => i.state === 'pending' && i.clubId === clubId && i.personId !== d.meId,
  );
}

/** your own open request to join, if you have one */
export function requestFor(d: Data, clubId: ID): JoinRequest | undefined {
  return d.joinRequests.find(
    (r) => r.state === 'pending' && r.clubId === clubId && r.personId === d.meId,
  );
}

/** people asking to join this club, for a member to answer */
export function pendingRequestsOf(d: Data, clubId: ID): JoinRequest[] {
  return d.joinRequests.filter(
    (r) => r.state === 'pending' && r.clubId === clubId && r.personId !== d.meId,
  );
}

/**
 * What the button on a club you are looking at should say. One place, because
 * four screens ask the same question and they must not disagree.
 */
export type DoorState = 'member' | 'invited' | 'requested' | 'open';

export function doorState(d: Data, clubId: ID): DoorState {
  if (isMemberOf(d, clubId)) return 'member';
  if (inviteFor(d, clubId)) return 'invited';
  if (requestFor(d, clubId)) return 'requested';
  return 'open';
}

export interface HeaderCopy {
  title: string;
  sub: string;
}

export function headerCopy(d: Data, ui: UiState): HeaderCopy {
  /* a locked screen keeps its title and loses its subtitle: "nothing unread"
     and "nothing saved yet" both describe a person who is not there yet */
  if (isLocked(d, ui.screen)) return { title: ui.screen, sub: '' };

  const media = flat(d.posts, ['photo', 'video']);
  const logs = flat(d.posts, ['log']);
  const files = flat(d.posts, ['file']);
  const unread = unreadTotal(d);

  switch (ui.screen) {
    case 'feed':
      return { title: 'feed', sub: '' };
    case 'explore':
      return {
        title: 'explore',
        sub: ui.query.trim()
          ? `looking for "${ui.query.trim()}"`
          : d.clubs.length
            ? 'clubs, people and posts across the school'
            : 'search, and what is going on',
      };
    case 'clubs':
      return {
        title: 'clubs',
        sub: d.clubs.length
          ? `${plural(d.clubs.length, 'club', 'clubs')} at your school · ${followedClubs(d).length} you follow`
          : 'no clubs yet',
      };
    case 'gallery':
      return {
        title: 'gallery',
        sub: media.length
          ? `${plural(media.filter((x) => x.it.kind === 'photo').length, 'photo', 'photos')} & ${plural(
              media.filter((x) => x.it.kind === 'video').length,
              'clip',
              'clips',
            )} from every club`
          : 'nothing posted yet',
      };
    case 'logs':
      return {
        title: 'logs',
        sub: logs.length
          ? `${plural(logs.length, 'activity log', 'activity logs')}, newest first`
          : 'no logs yet',
      };
    case 'files':
      return {
        title: 'files',
        sub: files.length
          ? `${plural(files.length, 'attachment', 'attachments')} posted to your clubs`
          : 'no attachments yet',
      };
    case 'notifications': {
      const unseen = unseenCount(d);
      return {
        title: 'notifications',
        sub: unseen ? `${unseen} new` : d.notices.length ? 'nothing new' : 'nothing yet',
      };
    }
    case 'messages':
      return {
        title: 'messages',
        sub: unread ? plural(unread, 'unread thread', 'unread threads') : 'nothing unread',
      };
    case 'todo':
      return {
        title: 'todo',
        sub: `${plural(openTodoCount(d), 'thing', 'things')} left across your clubs`,
      };
    case 'saved': {
      const count = savedPosts(d).length;
      return { title: 'saved', sub: count ? plural(count, 'post', 'posts') : 'nothing saved yet' };
    }
    case 'settings': {
      const you = me(d);
      return { title: 'settings', sub: you ? `${you.name} · ${you.handle}` : 'this device' };
    }
    case 'privacy':
      return { title: 'privacy', sub: 'what franker stores and who can read it' };
    case 'profile': {
      const isClub = ui.profileKind === 'club';
      const count = postsOf(d, ui.profileOf, isClub).length;
      return { title: nameOf(d, ui.profileOf), sub: plural(count, 'post', 'posts') };
    }
    case 'post': {
      const post = d.posts.find((p) => p.id === ui.openPost);
      return {
        title: 'post',
        sub: post
          ? `${clubById(d, post.clubId)?.name || 'a club'} · ${plural(post.comments.length, 'comment', 'comments')}`
          : '',
      };
    }
    default:
      return { title: '', sub: '' };
  }
}
