import { EMPTY_DATA, type Data } from '@/data/types';
import { clearFiles } from './files';

const KEY = 'franker.data.v1';

/** everything the app knows, read back synchronously on boot */
export function loadData(): Data {
  if (typeof localStorage === 'undefined') return EMPTY_DATA;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY_DATA;
    const parsed = JSON.parse(raw) as Partial<Data>;
    return { ...EMPTY_DATA, ...parsed };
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

/** wipe state and every stored file */
export async function resetAll(): Promise<void> {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing to remove */
  }
  await clearFiles().catch(() => undefined);
}
