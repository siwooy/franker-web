import type { IconName } from '@/components/icons/Icon';
import type { Screen } from '@/data/types';

export interface NavEntry {
  key: string;
  label: string;
  icon: IconName;
  radius: string;
}

export const NAV: NavEntry[] = [
  { key: 'feed', label: 'feed', icon: 'feed', radius: '12px 9px 13px 10px' },
  { key: 'clubs', label: 'clubs', icon: 'personPlus', radius: '10px 13px 9px 12px' },
  { key: 'gallery', label: 'gallery', icon: 'gallery', radius: '13px 10px 12px 9px' },
  { key: 'messages', label: 'messages', icon: 'reply', radius: '9px 12px 10px 13px' },
  { key: 'todo', label: 'todo', icon: 'todo', radius: '12px 9px 13px 10px' },
  { key: 'you', label: 'you', icon: 'person', radius: '10px 13px 9px 12px' },
];

/** the phone tab bar drops "todo" — five targets, and gallery loses its lens */
export const PHONE_NAV: NavEntry[] = [
  { key: 'feed', label: 'feed', icon: 'feed', radius: '13px 10px 12px 11px' },
  { key: 'clubs', label: 'clubs', icon: 'personPlus', radius: '13px 10px 12px 11px' },
  { key: 'gallery', label: 'gallery', icon: 'photo', radius: '13px 10px 12px 11px' },
  { key: 'messages', label: 'messages', icon: 'reply', radius: '13px 10px 12px 11px' },
  { key: 'you', label: 'you', icon: 'person', radius: '13px 10px 12px 11px' },
];

/** a post reads as feed, a profile reads as you */
export function activeNavKey(screen: Screen): string {
  if (screen === 'post') return 'feed';
  if (screen === 'profile') return 'you';
  return screen;
}
