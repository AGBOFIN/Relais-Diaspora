// Client Echo (Laravel Echo + Pusher protocol) — RÉCEPTION SEULE.
//
// Le chat envoie les messages par REST (POST /missions/{id}/messages,
// voir src/lib/api) ; Echo n'est utilisé que pour recevoir les
// événements Reverb (nouveau message, changement d'état de mission…).
// Les événements backend ne sont pas encore émis — ce module est prêt
// à être branché quand ils le seront.
//
// Auth : channel private → POST /api/v1/broadcasting/auth avec le
// jeton Sanctum (cf. config/realtime.php côté backend).
import Echo from 'laravel-echo'
import Pusher from 'pusher-js'
import { getToken } from '../auth/session'

// Requis par pusher-js en dehors d'un bundler navigateur classique.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
;(window as any).Pusher = Pusher

export interface RealtimeConfig {
  /** Clé applicative Reverb (VITE_REVERB_APP_KEY). */
  key: string
  /** Hôte WebSocket, ex. ws://localhost:8080 (VITE_REVERB_HOST). */
  wsHost: string
  /** Port WS (VITE_REVERB_PORT, défaut 8080). */
  wsPort: number
  /** wss si TLS (VITE_REVERB_SCHEME). */
  forceTLS: boolean
  /** Base HTTP pour l'auth des channels privés (défaut '/api/v1'). */
  authEndpoint: string
}

function config(): RealtimeConfig | null {
  const key = import.meta.env.VITE_REVERB_APP_KEY
  const wsHost = import.meta.env.VITE_REVERB_HOST
  if (!key || !wsHost) return null // Realtime non configuré → no-op
  return {
    key,
    wsHost,
    wsPort: Number(import.meta.env.VITE_REVERB_PORT ?? 8080),
    forceTLS: import.meta.env.VITE_REVERB_SCHEME === 'https',
    authEndpoint: `${(import.meta.env.VITE_API_BASE_URL ?? '/api/v1').replace(/\/$/, '')}/broadcasting/auth`,
  }
}

let echo: Echo<'reverb'> | null = null

/**
 * Instance Echo unique (singleton). Null si Reverb non configuré —
 * l'appelant doit tolérer l'absence de temps réel (polling REST).
 */
export function getEcho(): Echo<'reverb'> | null {
  const cfg = config()
  if (!cfg) return null
  if (echo) return echo

  echo = new Echo({
    broadcaster: 'reverb',
    key: cfg.key,
    wsHost: cfg.wsHost,
    wsPort: cfg.wsPort,
    wssPort: cfg.wsPort,
    forceTLS: cfg.forceTLS,
    enabledTransports: ['ws', 'wss'],
    authEndpoint: cfg.authEndpoint,
    // Snapshot du jeton à la création du singleton : getEcho() est
    // appelé après login, et leaveAllChannels/getEcho.reset permet de
    // recréer la connexion si le jeton change.
    auth: {
      headers: (() => {
        const token = getToken()
        return token ? { Authorization: `Bearer ${token}` } : {}
      })(),
    },
  })
  return echo
}

/** Déconnecte et oublie l'instance (logout, changement de jeton). */
export function resetEcho(): void {
  echo?.disconnect()
  echo = null
}

/**
 * Écoute un channel privé de mission (ex. `private-mission.{id}`).
 * Retourne une fonction de désinscription. Null si Echo indisponible.
 */
export function subscribeMission(
  missionId: string,
  handlers: {
    onMessage?: (payload: { message: unknown }) => void
    onEvent?: (event: string, payload: unknown) => void
  },
): (() => void) | null {
  const instance = getEcho()
  if (!instance) return null

  const channel = instance.private(`mission.${missionId}`)
  // Événements broadcast Laravel : nom précédé d'un point ('.message').
  channel.listen('.message', (payload: unknown) => handlers.onMessage?.({ message: payload }))
  channel.listen('.mission.updated', (payload: unknown) =>
    handlers.onEvent?.('mission.updated', payload),
  )

  return () => {
    // leave() couvre aussi la variante privée (private-mission.{id}).
    instance.leave(`mission.${missionId}`)
  }
}
