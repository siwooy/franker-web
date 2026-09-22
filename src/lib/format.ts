import { R } from '@/styles/theme';

/** counts stay raw up to 999, then abbreviate — no fabricated engagement */
export function n(v: number): string {
  return v >= 1000 ? (v / 1000).toFixed(1).replace('.0', '') + 'k' : String(v);
}

/** first letter of a person's name, titles stripped */
export function ini(s: string): string {
  const clean = s.replace(/^(ms|mr|mx|mrs|dr)\.\s*/i, '').trim();
  return (clean[0] || '?').toLowerCase();
}

/** up to two initials for a club */
export function clubIni(s: string): string {
  return s
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toLowerCase();
}

export function url(src: string | undefined | null): string {
  return src ? `url(${src})` : 'none';
}

/**
 * A link someone typed, made safe to put in an href.
 *
 * React renders `javascript:` URLs; it only warns about them. Once posts are
 * shared between accounts, an unchecked href is stored XSS — one classmate
 * writes `javascript:` and everyone who clicks it runs their code on
 * franker.club. Only http and https ever come back from here.
 */
/**
 * A club's @tag, guessed from its name: lowercased, anything that is not a
 * letter or a digit collapsed to _, padded if that leaves it too short. The
 * same shape a username is, because @anything is one lookup.
 */
export function handleForClub(name: string): string {
  let base = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  if (base.length < 3) base = `club_${base}`.replace(/_+$/, '');
  return base.slice(0, 20);
}

export function safeHref(src: string | undefined | null): string | undefined {
  const raw = (src || '').trim();
  if (!raw) return undefined;
  // A bare "example.com" is what people actually type; assume https.
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  try {
    const parsed = new URL(candidate);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
      ? parsed.href
      : undefined;
  } catch {
    return undefined;
  }
}

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** "dev arora & toby ruiz & 1 other" — `&`, never "and" */
export function names(people: string[], extra = 0): string {
  if (!people.length) return '';
  const head =
    people.length > 1
      ? people.slice(0, -1).join(', ') + ' & ' + people[people.length - 1]
      : people[0];
  if (!extra) return head;
  return head + ' & ' + extra + (extra > 1 ? ' others' : ' other');
}

export function clock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  return Math.floor(sec / 60) + ':' + String(Math.floor(sec) % 60).padStart(2, '0');
}

/** cycles the four hand radii so no two neighbouring cards match */
export function rad(i: number): string {
  return [R.md, '11px 15px 12px 14px', '14px 12px 15px 11px', '12px 14px 11px 15px'][i % 4];
}

/** every third-or-seventh gallery tile runs two rows tall */
export function igSpan(i: number): number {
  const block = Math.floor(i / 9);
  const at = i % 9;
  return at === (block % 2 === 0 ? 2 : 6) ? 2 : 1;
}

let counter = 0;
/**
 * A fresh id. A real uuid where the platform gives one, because the server's
 * tables key on uuid columns and the id a post is born with on this device is
 * the id it keeps there. The fallback only runs on very old browsers, where
 * there is no server to disagree with.
 */
export function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  counter += 1;
  return `${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

/** "@mira" from a username, and a username from a handle */
export function handleOf(username: string): string {
  return '@' + username.replace(/^@+/, '');
}

export function usernameOf(handle: string): string {
  return handle.replace(/^@+/, '').trim().toLowerCase();
}

/** the server's rule for usernames: a-z 0-9 _ , 3-20 long */
export const USERNAME_RULE = /^[a-z0-9_]{3,20}$/;

/** "now", "12m", "4h", "3d", "2w" — short and honest */
export function since(ts: number): string {
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return 'now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
  const w = Math.floor(d / 7);
  if (w < 5) return `${w}w`;
  return `${Math.floor(d / 30)}mo`;
}

/** "just now", "12m ago" */
export function ago(ts: number): string {
  const s = since(ts);
  return s === 'now' ? 'just now' : `${s} ago`;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** "4:12 pm · 29 aug 2026" — lowercase, like everything else */
export function stamp(ts: number): string {
  const d = new Date(ts);
  const h = d.getHours();
  const hour = h % 12 === 0 ? 12 : h % 12;
  const time = `${hour}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
  return `${time} · ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "fri 24 oct, 4:10pm" — the default date on a fresh activity log */
export function logStamp(ts: number): string {
  const d = new Date(ts);
  const day = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][d.getDay()];
  const h = d.getHours();
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${day} ${d.getDate()} ${MONTHS[d.getMonth()]}, ${hour}:${String(d.getMinutes()).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`;
}

/** "240 kB", "1.1 MB" */
export function bytes(size: number): string {
  if (size < 1000) return `${size} B`;
  if (size < 1_000_000) return `${Math.round(size / 1000)} kB`;
  return `${(size / 1_000_000).toFixed(1)} MB`;
}

/** "pdf", "png" — the extension, or the mime subtype when there isn't one */
export function fileKind(name: string, mime = ''): string {
  const ext = name.includes('.') ? name.split('.').pop() || '' : '';
  if (ext) return ext.toLowerCase();
  return (mime.split('/')[1] || 'file').toLowerCase();
}

/** "@dev" from "dev arora" */
export function handleFor(name: string): string {
  const first = name.trim().split(/\s+/)[0] || 'member';
  return '@' + first.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** "joined september 2026" */
export function joinedStamp(ts: number): string {
  const full = [
    'january',
    'february',
    'march',
    'april',
    'may',
    'june',
    'july',
    'august',
    'september',
    'october',
    'november',
    'december',
  ];
  const d = new Date(ts);
  return `joined ${full[d.getMonth()]} ${d.getFullYear()}`;
}
