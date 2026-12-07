// Session Sanctum : le backend émet un token Bearer (pas de cookie
// httpOnly possible sans modifier le backend — choix documenté).
//
// Stockage : sessionStorage (par onglet, effacé à la fermeture) avec
// repli mémoire. C'est plus sûr que localStorage : un XSS ne peut
// pas le relire depuis un autre onglet/session, et la fenêtre
// d'exposition est limitée à l'onglet courant. Le prix : re-login à
// chaque nouvelle session de navigation — acceptable pour une PWA
// de service et préférable à un jeton persistant.
import type { Session, User } from '../types'

const STORAGE_KEY = 'relais.session'

interface StoredSession {
  token: string
  user: User
}

let memory: StoredSession | null = null

function readStorage(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredSession
    return parsed?.token && parsed?.user ? parsed : null
  } catch {
    return null
  }
}

function writeStorage(session: StoredSession | null): void {
  try {
    if (session) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // sessionStorage indisponible (navigation privée stricte…) :
    // le repli mémoire suffit pour la session en cours.
  }
}

export function saveSession(session: Session): void {
  memory = { token: session.token, user: session.user }
  writeStorage(memory)
}

export function getToken(): string | null {
  return (memory ?? readStorage())?.token ?? null
}

export function getUser(): User | null {
  return (memory ?? readStorage())?.user ?? null
}

export function isAuthenticated(): boolean {
  return getToken() !== null
}

export function clearSession(): void {
  memory = null
  writeStorage(null)
}
