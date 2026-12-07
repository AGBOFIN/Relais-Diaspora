// Cache hors connexion des lectures GET /missions*.
// Appelé par le client API après chaque réponse réussie ; lu par les
// écrans quand le réseau est absent. Purgé à la déconnexion.
import { cacheMission, getCachedMission, getCachedMissions } from './db'

/** Vrai si le payload ressemble à une mission (id + status). */
function isMissionPayload(payload: unknown): payload is { id: string } {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    typeof (payload as { id?: unknown }).id === 'string' &&
    'status' in (payload as object)
  )
}

/**
 * Enregistre en IndexedDB une réponse GET missions (détail ou liste).
 * Appelé en fire-and-forget depuis le client API.
 */
export function rememberMissions(payload: unknown): void {
  try {
    if (Array.isArray((payload as { data?: unknown[] })?.data)) {
      for (const item of (payload as { data: unknown[] }).data) {
        if (isMissionPayload(item)) void cacheMission(item.id, item)
      }
      return
    }
    if (isMissionPayload(payload)) void cacheMission(payload.id, payload)
  } catch {
    // IndexedDB indisponible (navigation privée…) : pas bloquant.
  }
}

export { getCachedMission, getCachedMissions }
