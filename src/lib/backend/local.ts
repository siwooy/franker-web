import { EMPTY_DATA, LOCAL_ME, type ID } from '@/data/types';
import { blobUrl, blobUrlSync, clearBlobs, deleteBlob, getBlob, putBlob, putBlobAs, saveBlobAs } from '../blobstore';
import { handleOf, joinedStamp, uid } from '../format';
import { clearData, exportData, hasLocalData, loadData, saveData } from '../storage';
import { thumbOf } from '../variants';
import { NO_WRITES, type Backend, type FileStore } from './types';

/**
 * One person, one browser. State goes to localStorage, files to IndexedDB.
 * This is what runs when the build has no server settings — `npm run dev`,
 * and any deploy that has not brought the Supabase stack up yet.
 */
export function createLocalBackend(): Backend {
  const files: FileStore = {
    put: (blob) => putBlob(blob),
    putPicture: async (full, thumb) => {
      if (!thumb) return putBlob(full);
      const stem = uid();
      await putBlobAs(`${stem}_thumb`, thumb);
      return putBlobAs(`${stem}_t`, full);
    },
    url: (id) => blobUrl(id),
    urlSync: (id) => blobUrlSync(id),
    remove: async (id) => {
      const thumb = thumbOf(id);
      if (thumb) await deleteBlob(thumb);
      await deleteBlob(id);
    },
    blob: (id) => getBlob(id),
    download: async (id, name) => {
      const blob = await getBlob(id);
      if (!blob) return false;
      saveBlobAs(blob, name);
      return true;
    },
  };

  return {
    mode: 'local',
    files,
    write: NO_WRITES,

    boot: async () => loadData(),
    onData: () => () => undefined,
    refresh: async () => undefined,
    persist: (data) => saveData(data),

    /* The profile on this device is made by the store's saveProfile; signUp
       exists so the setup sheet can call one thing in both modes. */
    signUp: async () => ({ needsEmailConfirmation: false }),
    signIn: async () => {
      throw new Error('there is no server to sign in to');
    },
    signOut: async () => undefined,
    usernameAvailable: async () => true,
    setUsername: async () => undefined,
    changePassword: async () => undefined,
    email: () => null,

    exportAll: (data) => exportData(data),
    resetAll: async () => {
      clearData();
      await clearBlobs().catch(() => undefined);
    },

    importLocal: async () => {
      throw new Error('nothing to import into — this is the device');
    },
    hasLocalData: () => hasLocalData(),
  };
}

/** what a brand new local profile looks like before the form fills it in */
export function localPerson(name: string, id: ID = LOCAL_ME) {
  return {
    id,
    name,
    handle: handleOf(name.split(/\s+/)[0] || 'you'),
    role: '',
    room: '',
    joined: joinedStamp(Date.now()),
    bio: '',
  };
}

export { EMPTY_DATA };
