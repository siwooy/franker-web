import type { Data, ID, Screen } from '@/data/types';

/**
 * The url is the screen.
 *
 * Every screen has a path, so a reload, a bookmark or a link sent to somebody
 * lands where it should instead of dumping them on the feed. The mapping is
 * pure and lives here rather than in the store, so both directions can be
 * tested without a browser.
 *
 *     /                 feed
 *     /explore          and the rest of the nav, by their own name
 *     /post/<id>        one post
 *     /@<name>          a person, or a club — both have tags
 *     /club/<id>        a club, for links written before clubs had one
 *
 * Both go by @tag, because 0013 gave clubs one. The id paths are kept because
 * links written before that exist and should keep working.
 */

/** the screens that are simply their own name */
const PLAIN: readonly Screen[] = [
  'explore',
  'clubs',
  'logs',
  'files',
  'notifications',
  'messages',
  'todo',
  'saved',
  'settings',
  'privacy',
];

export interface RouteState {
  screen: Screen;
  openPost: ID | null;
  profileOf: ID;
  profileKind: 'person' | 'club';
}

/** where the app currently is, as a path */
export function pathOf(ui: RouteState, data: Data): string {
  if (ui.screen === 'post') return ui.openPost ? `/post/${ui.openPost}` : '/';
  if (ui.screen === 'profile') {
    if (!ui.profileOf) return '/';
    if (ui.profileKind === 'club') {
      /* a club has a tag now, so it has an address made of that tag. the id
         path still resolves, for links written before there were handles. */
      const tag = (data.clubs.find((c) => c.id === ui.profileOf)?.handle || '').replace(/^@/, '');
      return tag ? `/@${tag}` : `/club/${ui.profileOf}`;
    }
    const handle = data.people.find((p) => p.id === ui.profileOf)?.handle || '';
    /* handle is stored with its @; a person with none falls back to the id so
       the url still round-trips */
    const name = handle.replace(/^@/, '');
    return name ? `/@${name}` : `/person/${ui.profileOf}`;
  }
  if (PLAIN.includes(ui.screen)) return `/${ui.screen}`;
  return '/';
}

/**
 * What a path means. Returns null for a path this app does not own, and for
 * an @username or id that is not in `data` yet — the caller decides whether
 * that means "still loading, try again" or "no such person".
 */
export function routeOf(path: string, data: Data): Partial<RouteState> | null {
  const clean = decodeURIComponent(path.replace(/\/+$/, '')) || '/';
  if (clean === '/' || clean === '') return { screen: 'feed' };

  const seg = clean.slice(1).split('/');

  if (PLAIN.includes(seg[0] as Screen) && seg.length === 1) {
    return { screen: seg[0] as Screen };
  }

  /* /gallery was its own screen until the grid moved inside explore. Links and
     bookmarks pointing at it still open the grid; the url then corrects itself
     to /explore, because pathOf no longer knows how to write /gallery. */
  if (seg[0] === 'gallery' && seg.length === 1) {
    return { screen: 'explore' };
  }

  if (seg[0] === 'post' && seg[1]) {
    return { screen: 'post', openPost: seg[1] };
  }

  if (seg[0] === 'club' && seg[1]) {
    if (!data.clubs.some((c) => c.id === seg[1])) return null;
    return { screen: 'profile', profileOf: seg[1], profileKind: 'club' };
  }

  if (seg[0] === 'person' && seg[1]) {
    if (!data.people.some((p) => p.id === seg[1])) return null;
    return { screen: 'profile', profileOf: seg[1], profileKind: 'person' };
  }

  /* One @ for both. A person wins a collision, the same way the mention
     autocomplete ranks them, because a name is the more specific thing to have
     typed — and the two namespaces are separate on the server, so a collision
     is possible. */
  if (seg[0].startsWith('@') && seg.length === 1) {
    const want = seg[0].slice(1).toLowerCase();
    const who = data.people.find((p) => p.handle.replace(/^@/, '').toLowerCase() === want);
    if (who) return { screen: 'profile', profileOf: who.id, profileKind: 'person' };
    const club = data.clubs.find((c) => (c.handle || '').replace(/^@/, '').toLowerCase() === want);
    if (club) return { screen: 'profile', profileOf: club.id, profileKind: 'club' };
    return null;
  }

  return null;
}

/** the link `copy link` and the share sheet hand out */
export function postLink(id: ID): string {
  return `${location.origin}/post/${id}`;
}

/** the same, pointed at one thing said underneath it */
export function commentLink(postId: ID, commentId: ID): string {
  return `${postLink(postId)}#c${commentId}`;
}
