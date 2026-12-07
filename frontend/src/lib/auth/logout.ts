// Déconnexion : appel API (best-effort) puis purge TOTALE des données
// locales — session, caches Workbox, IndexedDB, connexion Echo.
// Aucune donnée du compte précédent ne doit survivre sur l'appareil.
import { apiFetch } from '../api/client'
import { clearOfflineData } from '../offline/db'
import { resetEcho } from '../realtime/echo'
import { clearSession } from './session'

export async function logout(): Promise<void> {
  // 1) Révoquer le jeton côté serveur (best-effort : on purge même si
  //    l'appel échoue — réseau coupé, token déjà expiré…).
  try {
    await apiFetch('/auth/logout', { method: 'POST' })
  } catch {
    // ignoré : la purge locale est ce qui compte
  }

  // 2) Session (sessionStorage + repli mémoire).
  clearSession()

  // 3) Caches du service worker (précache + api-get-v1).
  try {
    if ('caches' in window) {
      const keys = await caches.keys()
      await Promise.all(keys.map((k) => caches.delete(k)))
    }
  } catch {
    // Cache Storage indisponible : rien à purger.
  }

  // 4) IndexedDB (missions hors connexion).
  try {
    await clearOfflineData()
  } catch {
    // IndexedDB indisponible : rien à purger.
  }

  // 5) Connexion temps réel.
  resetEcho()
}
