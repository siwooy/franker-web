import { useEffect, useState } from 'react';
import type { ID } from '@/data/types';
import { backend } from './backend';
import type { FilePurpose } from './backend/types';

/* Every file the app touches goes through here. Which store answers — the
   device's IndexedDB or the server's buckets — is the backend's business. */

export type { FilePurpose };

/** store a file, hand back the id that goes into app state */
export function putFile(blob: Blob, purpose: FilePurpose): Promise<ID> {
  return backend.files.put(blob, purpose);
}

export function deleteFile(id: ID): Promise<void> {
  return backend.files.remove(id);
}

/** the url for a stored file — null while it is still being fetched */
export function useFileUrl(id: ID | undefined): string | null {
  const [src, setSrc] = useState<string | null>(() => (id ? backend.files.urlSync(id) : null));

  useEffect(() => {
    if (!id) {
      setSrc(null);
      return;
    }
    const ready = backend.files.urlSync(id);
    if (ready) {
      setSrc(ready);
      return;
    }
    let live = true;
    backend.files.url(id).then((got) => live && setSrc(got));
    return () => {
      live = false;
    };
  }, [id]);

  return src;
}

/** drop a file to the user's disk under its own name */
export function downloadFile(id: ID, name: string): Promise<boolean> {
  return backend.files.download(id, name);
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

/**
 * Every image format a browser is willing to hand back from a file picker.
 *
 * `image/*` is what this used to say, and it is nearly right — but on some
 * android builds a .heic comes through with an empty type and is filtered out
 * of an `image/*` picker, so the extensions are listed alongside it. The
 * server's list is in infra/migrations/0014; the two are meant to agree.
 */
export const IMAGE_ACCEPT =
  'image/*,.jpg,.jpeg,.png,.webp,.gif,.heic,.heif,.avif,.bmp,.tif,.tiff';

/** the longest edge a picture needs for a banner, an avatar or a post */
const MAX_EDGE = 1800;

/**
 * Shrink a picture before it goes up.
 *
 * A photograph off a phone is 4 to 8 MB and four thousand pixels wide, and it
 * is about to be drawn into a box 640 across. Uploading the original costs the
 * person their data, costs the next reader theirs, and runs into the bucket's
 * size limit for no benefit anybody can see.
 *
 * Anything the browser cannot decode — heic, most obviously, which is what an
 * iPhone saves by default — comes back untouched rather than failing. That is
 * why the server's limit is still generous: this cannot help with the one
 * format that most needs it.
 */
export async function shrinkImage(file: File, maxEdge = MAX_EDGE): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;

  const src = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => {
      const el = new Image();
      el.onload = () => ok(el);
      el.onerror = () => no(new Error('cannot decode'));
      el.src = src;
    });

    const edge = Math.max(img.naturalWidth, img.naturalHeight);
    /* already small enough, and small enough on disk: leave it exactly as it is */
    if (edge <= maxEdge && file.size <= 1_500_000) return file;

    const scale = Math.min(1, maxEdge / edge);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.86));
    if (!blob || blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
    return new File([blob], name, { type: 'image/jpeg' });
  } catch {
    /* undecodable here is not undecodable everywhere — send the original */
    return file;
  } finally {
    URL.revokeObjectURL(src);
  }
}
