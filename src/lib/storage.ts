import { EMPTY_DATA, LOCAL_ME, type Data } from '@/data/types';

const KEY = 'franker.data.v1';

/** everything this device knows, read back synchronously on boot */
export function loadData(): Data {
  if (typeof localStorage === 'undefined') return EMPTY_DATA;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY_DATA;
    const parsed = JSON.parse(raw) as Partial<Data>;
    const data: Data = { ...EMPTY_DATA, ...parsed };
    /* data written before there was a `meId`: the profile was always 'me' */
    if (!data.meId && data.people.some((p) => p.id === LOCAL_ME)) data.meId = LOCAL_ME;
    return data;
  } catch {
    return EMPTY_DATA;
  }
}

export function saveData(data: Data): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* quota or private mode — the session still works, it just won't survive a reload */
  }
}

export function clearData(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing to remove */
  }
}

/** true when something was made on this device that a server could take */
export function hasLocalData(): boolean {
  const d = loadData();
  return d.clubs.length > 0 || d.posts.length > 0 || d.todos.length > 0 || d.sessions.length > 0;
}

/** hand the user their own data as a file */
export function exportData(data: Data): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = 'franker-data.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 4000);
}
