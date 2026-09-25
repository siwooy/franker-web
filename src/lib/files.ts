import { useEffect, useState } from 'react';
import type { ID } from '@/data/types';
import { backend } from './backend';
import type { FilePurpose } from './backend/types';
import { EDGE, shrinkTo } from './images';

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

/**
 * Shrink a picture before it goes up: an avatar to `EDGE.avatar`, a banner to
 * `EDGE.banner`. The work happens in lib/images, off the main thread.
 *
 * A photograph off a phone is 4 to 8 MB and four thousand pixels wide, and an
 * avatar is drawn at 34. Anything the browser cannot decode — heic, most
 * obviously, which is what an iPhone saves by default — comes back untouched
 * rather than failing, which is why the server's limit is still generous.
 */
export function shrinkImage(file: File, maxEdge: number = EDGE.banner): Promise<File> {
  return shrinkTo(file, maxEdge);
}

/** a photo and its feed copy, stored together; see lib/images */
export function putPicture(full: Blob, thumb: Blob | null, purpose: FilePurpose): Promise<ID> {
  return backend.files.putPicture(full, thumb, purpose);
}
