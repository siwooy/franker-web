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

/** the phone tab bar: five targets, the way x lays its own out; "you" is the avatar up top */
export const PHONE_NAV: NavEntry[] = [
  { key: 'feed', label: 'feed', icon: 'feed', radius: '13px 10px 12px 11px' },
  { key: 'explore', label: 'explore', icon: 'search', radius: '13px 10px 12px 11px' },
  { key: 'clubs', label: 'clubs', icon: 'personPlus', radius: '13px 10px 12px 11px' },
  { key: 'notifications', label: 'notifications', icon: 'bell', radius: '13px 10px 12px 11px' },
  { key: 'messages', label: 'messages', icon: 'reply', radius: '13px 10px 12px 11px' },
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
