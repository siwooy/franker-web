import type { ID } from '@/data/types';

/**
 * A photo uploaded with a feed-sized copy says so in its own id: it ends in
 * `_t` (plus its extension, on the server), and the copy sits beside it under
 * the same name ending `_thumb`. Ids from before there were copies never
 * match, so nothing had to be migrated to tell the two apart.
 *
 * Its own module, importing nothing that runs: the backend needs it to delete
 * a picture's copy along with the picture, and lib/images needs the backend.
 */
const MARK = /_t(\.[a-z0-9]+)?$/i;

/** the feed copy of a photo uploaded with one, or null */
export function thumbOf(id: ID | undefined): ID | null {
  return id && MARK.test(id) ? id.replace(MARK, '_thumb') : null;
}
