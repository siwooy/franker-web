import { useEffect, useState } from 'react';
import type { ID } from '@/data/types';
import { uid } from './format';

/* Photos, clips, sketches and attachments are real files. Their bytes live in
   IndexedDB (localStorage is far too small for them); the app state only ever
   carries the id. */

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
export async function putFile(blob: Blob): Promise<ID> {
  const id = uid();
  await tx('readwrite', (s) => s.put(blob, id));
  return id;
}

export async function getFile(id: ID): Promise<Blob | undefined> {
  return tx<Blob | undefined>('readonly', (s) => s.get(id));
}

export async function deleteFile(id: ID): Promise<void> {
  await tx('readwrite', (s) => s.delete(id));
}

export async function clearFiles(): Promise<void> {
  await tx('readwrite', (s) => s.clear());
}

/* Object URLs are minted once per file id and shared, so the same photo in the
   feed, the gallery and the lightbox is one decode, not three. */
const urls = new Map<ID, string>();
const pending = new Map<ID, Promise<string | null>>();

function resolve(id: ID): Promise<string | null> {
  const ready = urls.get(id);
  if (ready) return Promise.resolve(ready);
  let inflight = pending.get(id);
  if (!inflight) {
    inflight = getFile(id)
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

/** the object URL for a stored file — null while it is still being read */
export function useFileUrl(id: ID | undefined): string | null {
  const [src, setSrc] = useState<string | null>(() => (id ? urls.get(id) || null : null));

  useEffect(() => {
    if (!id) {
      setSrc(null);
      return;
    }
    const ready = urls.get(id);
    if (ready) {
      setSrc(ready);
      return;
    }
    let live = true;
    resolve(id).then((got) => live && setSrc(got));
    return () => {
      live = false;
    };
  }, [id]);

  return src;
}

/** drop a file to the user's disk under its own name */
export async function downloadFile(id: ID, name: string): Promise<boolean> {
  const blob = await getFile(id);
  if (!blob) return false;
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 4000);
  return true;
}

/** ask for files of a given type; resolves empty if the picker is dismissed */
export function pickFiles(accept: string, multiple = false): Promise<File[]> {
  return new Promise((resolve_) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.multiple = multiple;
    input.style.display = 'none';
    document.body.appendChild(input);
    let done = false;
    const finish = (files: File[]) => {
      if (done) return;
      done = true;
      input.remove();
      resolve_(files);
    };
    input.addEventListener('change', () => finish(Array.from(input.files || [])));
    input.addEventListener('cancel', () => finish([]));
    input.click();
  });
}
