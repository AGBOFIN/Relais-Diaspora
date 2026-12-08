// IndexedDB via idb : missions consultées lisibles hors connexion
// + file d'attente des actions faites hors ligne (rejouées au retour réseau).
import { openDB, type IDBPDatabase } from 'idb';

const DB_NAME = 'relais-diaspora';
const DB_VERSION = 1;

export interface CachedMission {
  id: string;
  data: unknown;
  cached_at: number;
}

export interface QueuedAction {
  id: string;
  path: string;
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body: unknown;
  headers?: Record<string, string>;
  created_at: number;
  attempts: number;
}

let dbPromise: Promise<IDBPDatabase> | null = null;

function db(): Promise<IDBPDatabase> {
  dbPromise ??= openDB(DB_NAME, DB_VERSION, {
    upgrade(d) {
      d.createObjectStore('missions', { keyPath: 'id' });
      d.createObjectStore('queue', { keyPath: 'id' });
    },
  });
  return dbPromise;
}

// ---- Missions en cache ----
export async function cacheMission(id: string, data: unknown): Promise<void> {
  const store = await db();
  await store.put('missions', { id, data, cached_at: Date.now() } satisfies CachedMission);
}

export async function getCachedMission(id: string): Promise<CachedMission | undefined> {
  const store = await db();
  return store.get('missions', id);
}

export async function listCachedMissions(): Promise<CachedMission[]> {
  const store = await db();
  return store.getAll('missions');
}

// ---- File d'attente hors connexion ----
export async function enqueueAction(
  action: Omit<QueuedAction, 'id' | 'created_at' | 'attempts'>,
): Promise<void> {
  const store = await db();
  await store.put('queue', {
    ...action,
    id: crypto.randomUUID(),
    created_at: Date.now(),
    attempts: 0,
  } satisfies QueuedAction);
}

export async function listQueuedActions(): Promise<QueuedAction[]> {
  const store = await db();
  return store.getAll('queue');
}

export async function removeQueuedAction(id: string): Promise<void> {
  const store = await db();
  await store.delete('queue', id);
}

/**
 * Vide tout le stockage hors ligne (missions en cache + file
 * d'attente). Appelé à la déconnexion : les données d'un compte ne
 * doivent jamais rester lisibles pour le suivant sur le même appareil.
 */
export async function clearOfflineData(): Promise<void> {
  const store = await db();
  const tx = store.transaction(['missions', 'queue'], 'readwrite');
  await Promise.all([tx.objectStore('missions').clear(), tx.objectStore('queue').clear(), tx.done]);
}

export async function bumpQueuedAction(id: string): Promise<void> {
  const store = await db();
  const tx = store.transaction('queue', 'readwrite');
  const action = await tx.store.get(id);
  if (action) await tx.store.put({ ...action, attempts: action.attempts + 1 });
  await tx.done;
}
