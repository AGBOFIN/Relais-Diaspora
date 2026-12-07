// Enregistrement du service worker hors du cycle de rendu React :
// registerSW() est idempotent, onNeedRefresh notifie les abonnés
// (UpdatePrompt) via un micro event-target.
import { registerSW } from 'virtual:pwa-register'

type Listener = () => void

const listeners = new Set<Listener>()
let updateFn: ((reloadPage?: boolean) => Promise<void>) | null = null

/** À appeler une fois au montage de l'app (UpdatePrompt). */
export function initPwaRegister(): void {
  if (updateFn) return
  updateFn = registerSW({
    onNeedRefresh() {
      for (const l of listeners) l()
    },
    onOfflineReady() {
      // Précache complet : l'app est utilisable hors connexion.
    },
  })
}

/** Abonnement « nouvelle version disponible ». Retourne un unsubscribe. */
export function onNeedRefresh(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Applique la mise à jour (skipWaiting côté SW + reload). */
export function applyUpdate(): Promise<void> {
  return updateFn?.(true) ?? Promise.resolve()
}
