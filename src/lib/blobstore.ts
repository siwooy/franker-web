import type { ID } from '@/data/types';
import { uid } from './format';

/* The on-device blob store. Photos, clips, sketches and attachments are real
   files; their bytes live in IndexedDB (localStorage is far too small for
   them) and app state only ever carries the id. With a server this is still
   used for the one-time "upload what's on this device" import. */

const DB_NAME = 'franker-files';
const STORE = 'blobs';

let dbPromise: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const req = run(t.objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }),
  );
}

/** store a blob, hand back the id that goes into app state */
export async function putBlob(blob: Blob): Promise<ID> {
  const id = uid();
  await tx('readwrite', (s) => s.put(blob, id));
  return id;
}

/** store a blob under an id the caller chose — a photo and its feed copy share a stem */
export async function putBlobAs(id: ID, blob: Blob): Promise<ID> {
  await tx('readwrite', (s) => s.put(blob, id));
  return id;
}

export async function getBlob(id: ID): Promise<Blob | undefined> {
  return tx<Blob | undefined>('readonly', (s) => s.get(id));
}

export async function deleteBlob(id: ID): Promise<void> {
  await tx('readwrite', (s) => s.delete(id));
}

export async function clearBlobs(): Promise<void> {
  await tx('readwrite', (s) => s.clear());
}

/* Object URLs are minted once per file id and shared, so the same photo in the
   feed, the gallery and the lightbox is one decode, not three. */
const urls = new Map<ID, string>();
const pending = new Map<ID, Promise<string | null>>();

export function blobUrl(id: ID): Promise<string | null> {
  const ready = urls.get(id);
  if (ready) return Promise.resolve(ready);
  let inflight = pending.get(id);
  if (!inflight) {
    inflight = getBlob(id)
      .then((blob) => {
        if (!blob) return null;
        const objectUrl = URL.createObjectURL(blob);
        urls.set(id, objectUrl);
        return objectUrl;
      })
      .catch(() => null)
      .finally(() => pending.delete(id));
    pending.set(id, inflight);
  }
  return inflight;
}

export function blobUrlSync(id: ID): string | null {
  return urls.get(id) || null;
}

/** drop a blob to the user's disk under a name */
export function saveBlobAs(blob: Blob, name: string): void {
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 4000);
}
