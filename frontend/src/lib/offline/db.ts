// Couche IndexedDB minimale (aucune dépendance) pour le mode hors
// connexion : cache des missions GET, purgé à la déconnexion.
// Une seule base « relais-offline », un store « missions » (clé = id)
// et un store « meta » (horodatage de synchro).

const DB_NAME = 'relais-offline'
const DB_VERSION = 1

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('missions')) {
        db.createObjectStore('missions', { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta')
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<unknown>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(store, mode)
        const req = fn(t.objectStore(store))
        req.onsuccess = () => resolve(req.result as T)
        req.onerror = () => reject(req.error)
        t.oncomplete = () => db.close()
      }),
  )
}

export interface CachedMission {
  id: string
  payload: unknown
  cached_at: string
}

/** Upsert une mission (payload = réponse JSON de l'API). */
export function cacheMission(id: string, payload: unknown): Promise<void> {
  return tx<CachedMission>('missions', 'readwrite', (s) =>
    s.put({ id, payload, cached_at: new Date().toISOString() }),
  ).then(() => undefined)
}

export function getCachedMission<T = unknown>(id: string): Promise<T | null> {
  return tx<CachedMission | undefined>('missions', 'readonly', (s) => s.get(id)).then(
    (row) => (row ? (row.payload as T) : null),
  )
}

export function getCachedMissions<T = unknown>(): Promise<T[]> {
  return tx<CachedMission[]>('missions', 'readonly', (s) => s.getAll()).then((rows) =>
    (rows ?? []).map((r) => r.payload as T),
  )
}

/** Horodatage de la dernière synchro réussie (pour l'UI « hors connexion »). */
export function setSyncTime(iso: string): Promise<void> {
  return tx('meta', 'readwrite', (s) => s.put(iso, 'last_sync')).then(() => undefined)
}

export function getSyncTime(): Promise<string | null> {
  return tx<string | undefined>('meta', 'readonly', (s) => s.get('last_sync')).then(
    (v) => v ?? null,
  )
}

/** Purge complète — appelée à la déconnexion (aucune donnée du
 *  compte précédent ne doit survivre sur l'appareil). */
export function clearOfflineData(): Promise<void> {
  return openDb().then(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const t = db.transaction(['missions', 'meta'], 'readwrite')
        t.objectStore('missions').clear()
        t.objectStore('meta').clear()
        t.oncomplete = () => {
          db.close()
          resolve()
        }
        t.onerror = () => reject(t.error)
      }),
  )
}
