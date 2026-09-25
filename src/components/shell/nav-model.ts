import type { IconName } from '@/components/icons/Icon';
import type { Screen } from '@/data/types';

export interface NavEntry {
  key: string;
  label: string;
  icon: IconName;
  radius: string;
}

/**
 * The rail. The first release had six entries; this one reads the way x's
 * left column does — home, explore, notifications, messages, bookmarks and
 * you — with franker's own clubs, gallery and todo kept where they were.
 */
export const NAV: NavEntry[] = [
  { key: 'feed', label: 'feed', icon: 'feed', radius: '12px 9px 13px 10px' },
  { key: 'explore', label: 'explore', icon: 'search', radius: '10px 13px 9px 12px' },
  { key: 'clubs', label: 'clubs', icon: 'personPlus', radius: '13px 10px 12px 9px' },
  { key: 'notifications', label: 'notifications', icon: 'bell', radius: '12px 9px 13px 10px' },
  { key: 'messages', label: 'messages', icon: 'reply', radius: '10px 13px 9px 12px' },
  { key: 'todo', label: 'todo', icon: 'todo', radius: '13px 10px 12px 9px' },
  { key: 'saved', label: 'saved', icon: 'bookmark', radius: '9px 12px 10px 13px' },
  { key: 'you', label: 'you', icon: 'person', radius: '12px 9px 13px 10px' },
];

/**
 * The phone tab bar: five targets. Clubs is not one of them — explore finds
 * clubs as well as everything else — and the last is you, drawn as your own
 * face, the way every social app ends its bar. The top bar that used to hold
 * your picture only shows on the feed now, so this is the way to your page
 * from anywhere.
 */
export const PHONE_NAV: NavEntry[] = [
  { key: 'feed', label: 'feed', icon: 'feed', radius: '13px 10px 12px 11px' },
  { key: 'explore', label: 'explore', icon: 'search', radius: '13px 10px 12px 11px' },
  { key: 'notifications', label: 'notifications', icon: 'bell', radius: '13px 10px 12px 11px' },
  { key: 'messages', label: 'messages', icon: 'reply', radius: '13px 10px 12px 11px' },
  { key: 'you', label: 'you', icon: 'person', radius: '13px 10px 12px 11px' },
];

/**
 * A post reads as feed, a profile and settings read as you, and logs, files and
 * gallery read as explore — gallery because the grid is a section of explore
 * now rather than an entry of its own.
 */
export function activeNavKey(screen: Screen): string {
  if (screen === 'post') return 'feed';
  if (screen === 'profile' || screen === 'settings' || screen === 'privacy') return 'you';
  if (screen === 'logs' || screen === 'files' || screen === 'gallery') return 'explore';
  return screen;
}
