import type { Data } from '@/data/types';
import {
  clubById,
  flat,
  followedClubs,
  isUnread,
  nameOf,
  postsOf,
  type UiState,
} from '@/state/store';
import { plural } from './format';

export function unreadTotal(d: Data): number {
  return d.threads.filter(isUnread).length;
}

export function openTodoCount(d: Data): number {
  return d.todos.filter((t) => !t.done).length;
}

export interface HeaderCopy {
  title: string;
  sub: string;
}

export function headerCopy(d: Data, ui: UiState): HeaderCopy {
  const media = flat(d.posts, ['photo', 'video']);
  const logs = flat(d.posts, ['log']);
  const files = flat(d.posts, ['file']);
  const unread = unreadTotal(d);

  switch (ui.screen) {
    case 'feed':
      return { title: 'feed', sub: '' };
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
