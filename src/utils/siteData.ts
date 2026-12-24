const DEFAULT_IDB_DATABASES = ['keyval-store'];
const IDB_DELETE_TIMEOUT_MS = 2500;

export interface ClearCacheResult {
  cachesDeleted: number;
  serviceWorkersUnregistered: number;
  errors: string[];
}

export interface ClearSiteDataResult extends ClearCacheResult {
  databasesDeleted: number;
  localStorageCleared: boolean;
  sessionStorageCleared: boolean;
}

/**
 * Deletes all Cache Storage entries for the current origin.
 */
export async function clearCacheStorage(): Promise<{ deleted: number; errors: string[] }> {
  const errors: string[] = [];
  if (typeof window === 'undefined' || !('caches' in window)) {
    return { deleted: 0, errors };
  }

  let deleted = 0;
  try {
    const cacheNames = await window.caches.keys();
    const results = await Promise.all(
      cacheNames.map(async (name) => {
        try {
          return await window.caches.delete(name);
        } catch (err) {
          errors.push(`Failed to delete cache "${name}": ${String(err)}`);
          return false;
        }
      })
    );
    deleted = results.filter(Boolean).length;
  } catch (err) {
    errors.push(`Failed to enumerate caches: ${String(err)}`);
  }

  return { deleted, errors };
}

/**
 * Unregisters all Service Worker registrations for the current origin.
 */
export async function unregisterServiceWorkers(): Promise<{ unregistered: number; errors: string[] }> {
  const errors: string[] = [];
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return { unregistered: 0, errors };
  }

  let unregistered = 0;
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    const results = await Promise.all(
      registrations.map(async (registration) => {
        try {
          return await registration.unregister();
        } catch (err) {
          errors.push(`Failed to unregister service worker: ${String(err)}`);
          return false;
        }
      })
    );
    unregistered = results.filter(Boolean).length;
  } catch (err) {
    errors.push(`Failed to read service worker registrations: ${String(err)}`);
  }

  return { unregistered, errors };
}

function deleteSingleDatabase(name: string): Promise<'deleted' | 'blocked' | 'error'> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (status: 'deleted' | 'blocked' | 'error') => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(status);
    };

    const timer = window.setTimeout(() => finish('blocked'), IDB_DELETE_TIMEOUT_MS);

    try {
      const request = window.indexedDB.deleteDatabase(name);
      request.onsuccess = () => finish('deleted');
      request.onerror = () => finish('error');
      request.onblocked = () => finish('blocked');
    } catch {
      finish('error');
    }
  });
}

/**
 * Deletes all IndexedDB databases for the current origin, falling back to
 * known app databases when `indexedDB.databases()` is unavailable.
 */
export async function clearIndexedDBDatabases(): Promise<{ deleted: number; errors: string[] }> {
  const errors: string[] = [];
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return { deleted: 0, errors };
  }

  const dbNames = new Set<string>(DEFAULT_IDB_DATABASES);
  try {
    if (typeof window.indexedDB.databases === 'function') {
      const list = await window.indexedDB.databases();
      list.forEach((info) => {
        if (info?.name) dbNames.add(info.name);
      });
    }
  } catch (err) {
    errors.push(`Failed to enumerate IndexedDB databases: ${String(err)}`);
  }

  let deleted = 0;
  for (const name of dbNames) {
    const status = await deleteSingleDatabase(name);
    if (status === 'deleted') {
      deleted += 1;
    } else if (status === 'error') {
      errors.push(`Failed to delete IndexedDB database "${name}".`);
    } else if (status === 'blocked') {
      errors.push(`IndexedDB database "${name}" deletion was blocked by an open connection.`);
    }
  }

  return { deleted, errors };
}

/**
 * Safe cache cleanup: clears Cache Storage and unregisters Service Workers
 * while keeping drawings, PDFs, videos, timers, and user settings intact.
 */
export async function clearAppCache(): Promise<ClearCacheResult> {
  const [cacheRes, swRes] = await Promise.all([
    clearCacheStorage(),
    unregisterServiceWorkers(),
  ]);

  return {
    cachesDeleted: cacheRes.deleted,
    serviceWorkersUnregistered: swRes.unregistered,
    errors: [...cacheRes.errors, ...swRes.errors],
  };
}

/**
 * Full site data reset: clears Cache Storage, Service Workers, localStorage,
 * sessionStorage, and IndexedDB for the current origin.
 */
export async function clearAllSiteData(): Promise<ClearSiteDataResult> {
  const [cacheRes, swRes, idbRes] = await Promise.all([
    clearCacheStorage(),
    unregisterServiceWorkers(),
    clearIndexedDBDatabases(),
  ]);

  const errors = [...cacheRes.errors, ...swRes.errors, ...idbRes.errors];
  let localStorageCleared = false;
  let sessionStorageCleared = false;

  try {
    window.localStorage.clear();
    localStorageCleared = true;
  } catch (err) {
    errors.push(`Failed to clear localStorage: ${String(err)}`);
  }

  try {
    window.sessionStorage.clear();
    sessionStorageCleared = true;
  } catch (err) {
    errors.push(`Failed to clear sessionStorage: ${String(err)}`);
  }

  return {
    cachesDeleted: cacheRes.deleted,
    serviceWorkersUnregistered: swRes.unregistered,
    databasesDeleted: idbRes.deleted,
    localStorageCleared,
    sessionStorageCleared,
    errors,
  };
}

/**
 * Reloads the current app window to pick up fresh network assets.
 */
export function reloadAppFresh(): void {
  window.location.reload();
}
