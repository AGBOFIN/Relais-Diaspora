// Client HTTP vers l'API Laravel (contrat openapi.yaml).
// - Base URL : VITE_API_BASE_URL, défaut '/api/v1' (same-origin,
//   proxyée par Vite en dev et par nginx en prod).
// - Auth : Bearer Sanctum via src/lib/auth/session.
// - Erreurs : ApiError expose status, message et `errors` (422 par
//   champ — ex. « coordonnées interdites » sur details/note/comment/city).
import { clearSession, getToken } from '../auth/session'
import { rememberMissions } from '../offline/cache'

export class ApiError extends Error {
  readonly status: number
  /** Erreurs de validation 422 indexées par champ (contrat). */
  readonly errors?: Record<string, string[]>
  /** Corps brut de la réponse d'erreur (ex. attempts_left sur OTP). */
  readonly data?: unknown

  constructor(status: number, message: string, errors?: Record<string, string[]>, data?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
    this.data = data
  }
}

export interface RequestOptions {
  /** Verbe HTTP (défaut : POST si corps, sinon GET). */
  method?: string
  /** Corps JSON (sérialisé automatiquement). */
  json?: unknown
  /** Corps multipart (fichiers) — prioritaire sur `json`. */
  form?: FormData
  /** En-têtes additionnels (ex. Idempotency-Key sur POST /payments). */
  headers?: Record<string, string>
  /** Query string déjà encodée (« ?mission_id=… »). */
  query?: string
  /** Ne pas envoyer le token (endpoints publics : auth/*). */
  anonymous?: boolean
  /** Réponse binaire (reçu PDF) — retourne le Response brut. */
  raw?: boolean
}

function apiBase(): string {
  return (import.meta.env.VITE_API_BASE_URL ?? '/api/v1').replace(/\/$/, '')
}

/**
 * Appel API typé. Décode le JSON ou lève ApiError sur statut ≥ 400.
 * Sur 401 avec un token présent, la session est purgeée (jeton
 * révoqué/expiré) — l'appelant décide de la redirection UI.
 */
export async function apiFetch<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...options.headers }
  const token = options.anonymous ? null : getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let body: BodyInit | undefined
  if (options.form) {
    body = options.form // le navigateur pose le boundary multipart
  } else if (options.json !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(options.json)
  }

  const res = await fetch(`${apiBase()}${path}${options.query ?? ''}`, {
    method: options.method ?? (body ? 'POST' : 'GET'),
    headers,
    body,
  })

  if (options.raw) return res as unknown as T

  const text = await res.text()
  const data = text ? (JSON.parse(text) as Record<string, unknown>) : null

  if (!res.ok) {
    if (res.status === 401 && token) clearSession()
    const message =
      (data?.message as string | undefined) ??
      (res.status === 429 ? 'Trop de requêtes, réessayez dans un instant.' : `Erreur ${res.status}`)
    throw new ApiError(res.status, message, data?.errors as Record<string, string[]> | undefined, data)
  }

  // Cache IndexedDB des lectures missions (consultation hors ligne).
  // Fire-and-forget : jamais bloquant pour l'appelant.
  const effectiveMethod = options.method ?? (body ? 'POST' : 'GET')
  if (effectiveMethod === 'GET' && path.startsWith('/missions')) {
    void Promise.resolve(data).then(rememberMissions)
  }

  return data as T
}

/** Raccourci pour les verbes explicites. */
export const api = {
  get: <T>(path: string, options?: Omit<RequestOptions, 'json' | 'form'>) =>
    apiFetch<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, json?: unknown, options?: Omit<RequestOptions, 'json' | 'form'>) =>
    apiFetch<T>(path, { ...options, json, method: 'POST' }),
  postForm: <T>(path: string, form: FormData, options?: Omit<RequestOptions, 'json' | 'form'>) =>
    apiFetch<T>(path, { ...options, form, method: 'POST' }),
}

/** Listes du contrat : enveloppe `{ data: [...] }` (pas de `meta` —
 *  la pagination `?page=` existe sur /messages, voir écarts §22). */
export function listData<T>(payload: { data: T[] }): T[] {
  return payload.data
}

/** Message d'erreur 422 par champ, pour affichage sous un input. */
export function fieldErrors(error: unknown, field: string): string[] {
  if (error instanceof ApiError) return error.errors?.[field] ?? []
  return []
}
