import type { Data, ID } from '@/data/types';

/**
 * @mentions.
 *
 * A mention is not stored anywhere — it is the text, and it is resolved when
 * the text is read. That is deliberate: it means a mention cannot go stale
 * against a renamed account, needs no table, no migration and no write path,
 * and a post exported to json still says who it was talking to.
 *
 * The cost is that a username change breaks old mentions. franker's usernames
 * match `USERNAME_RULE` and change rarely; a table of mention rows would have
 * its own version of the same problem pointed the other way — a mention that
 * still resolves to an account nobody recognises by that name any more.
 */

/** the shape of an @handle: the same 3-20 of a-z, 0-9 or _ that an account is */
const HANDLE = '[a-z0-9_]{1,20}';

/**
 * Matched only at a word boundary, so an email address is not a mention and
 * neither is the middle of a word. The leading character is captured so it can
 * be put back — javascript has no lookbehind everywhere worth relying on.
 */
const MENTION = new RegExp(`(^|[^\\w@/])@(${HANDLE})`, 'gi');

export interface TextPart {
  text: string;
  /** set when this part is an @mention that resolves to somebody real */
  personId?: ID;
  /** or to a club — @optics is the club, not a person, when only the club has it */
  clubId?: ID;
}

/** what an @handle can turn out to be */
export interface Tagged {
  id: ID;
  name: string;
  handle: string;
  avatarId?: ID;
  club: boolean;
}

/** the word being typed at the caret, when it is an @mention and nothing else */
export function mentionAtCaret(value: string, caret: number): { query: string; from: number } | null {
  const upto = value.slice(0, caret);
  const at = upto.lastIndexOf('@');
  if (at < 0) return null;
  /* an @ only starts a mention at the start or after a space */
  const before = at === 0 ? '' : upto[at - 1];
  if (before && !/\s/.test(before)) return null;
  const query = upto.slice(at + 1);
  if (!/^[a-z0-9_]*$/i.test(query) || query.length > 20) return null;
  return { query: query.toLowerCase(), from: at };
}

/** everybody and every club taggable by @, people first */
export function taggable(data: Data): Tagged[] {
  return [
    ...data.people.map((p) => ({
      id: p.id,
      name: p.name,
      handle: p.handle,
      avatarId: p.avatarId,
      club: false,
    })),
    ...data.clubs
      .filter((c) => !!c.handle)
      .map((c) => ({ id: c.id, name: c.name, handle: c.handle!, avatarId: c.avatarId, club: true })),
  ];
}

/**
 * Everyone whose handle or name starts the way this mention does. People rank
 * above clubs at the same score, which is also the tie-break when a person and
 * a club share a handle — the two namespaces are separate on the server and
 * something has to win here.
 */
export function mentionMatches(data: Data, query: string, limit = 6): Tagged[] {
  const q = query.toLowerCase();
  const rank = (handle: string, name: string) =>
    handle.startsWith(q) ? 0 : name.startsWith(q) ? 1 : handle.includes(q) || name.includes(q) ? 2 : -1;
  return taggable(data)
    .map((t) => ({ t, at: rank(t.handle.replace(/^@/, '').toLowerCase(), t.name.toLowerCase()) }))
    .filter((x) => q === '' || x.at >= 0)
    .sort(
      (a, b) =>
        a.at - b.at || Number(a.t.club) - Number(b.t.club) || a.t.name.localeCompare(b.t.name),
    )
    .slice(0, limit)
    .map((x) => x.t);
}

/** replace the mention being typed with a whole one, and say where the caret goes */
export function completeMention(
  value: string,
  caret: number,
  handle: string,
): { value: string; caret: number } {
  const here = mentionAtCaret(value, caret);
  if (!here) return { value, caret };
  const bare = handle.replace(/^@/, '');
  const rest = value.slice(caret);
  /* one space after the name, and only if there is not one there already —
     completing in the middle of a sentence should not leave a gap */
  const gap = rest.startsWith(' ') ? '' : ' ';
  const head = `${value.slice(0, here.from)}@${bare}${gap}`;
  return { value: head + rest, caret: head.length };
}

/**
 * Text split into plain runs and mentions. A mention that matches nobody stays
 * plain text — an @ in a sentence is usually just an @.
 */
export function splitMentions(data: Data, text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const m of text.matchAll(MENTION)) {
    const [whole, lead, handle] = m;
    const start = (m.index ?? 0) + lead.length;
    const who = personByHandle(data, handle);
    const club = who ? undefined : clubByHandle(data, handle);
    if (!who && !club) continue;
    if (start > last) parts.push({ text: text.slice(last, start) });
    parts.push({ text: `@${handle}`, personId: who?.id, clubId: club?.id });
    last = (m.index ?? 0) + whole.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts.length ? parts : [{ text }];
}

export function personByHandle(data: Data, handle: string) {
  const want = handle.replace(/^@/, '').toLowerCase();
  return data.people.find((p) => p.handle.replace(/^@/, '').toLowerCase() === want);
}

export function clubByHandle(data: Data, handle: string) {
  const want = handle.replace(/^@/, '').toLowerCase();
  return data.clubs.find((c) => (c.handle || '').replace(/^@/, '').toLowerCase() === want);
}

/**
 * Whether this text mentions this exact handle. Takes the handle rather than
 * the person so the notices can ask without carrying the whole people list.
 */
export function mentionsHandle(text: string, handle: string): boolean {
  const want = handle.replace(/^@/, '').toLowerCase();
  for (const m of text.matchAll(MENTION)) if (m[2].toLowerCase() === want) return true;
  return false;
}

/** whether this text mentions this person — the notifications ask it */
export function mentions(data: Data, text: string, personId: ID): boolean {
  return splitMentions(data, text).some((p) => p.personId === personId);
}
