// Client HTTP minimal : Bearer depuis la session en mémoire,
// Idempotency-Key pour les mutations à effet unique, erreurs typées.
import { getToken, setSession } from './session';

export const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '') + '/api/v1';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public body?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  idempotencyKey?: string;
  signal?: AbortSignal;
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, headers = {}, idempotencyKey, signal } = options;
  const token = getToken();

  const finalHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...headers,
  };
  if (body !== undefined && !(body instanceof FormData)) {
    finalHeaders['Content-Type'] = 'application/json';
  }
  if (token) finalHeaders.Authorization = `Bearer ${token}`;
  if (idempotencyKey) finalHeaders['Idempotency-Key'] = idempotencyKey;

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: finalHeaders,
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
      signal,
    });
  } catch {
    throw new ApiError(0, 'Réseau indisponible. Vérifiez votre connexion.');
  }

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  const data: unknown = text ? JSON.parse(text) : null;

  if (!response.ok) {
    // Jeton expiré/révoqué en cours de session : purge + retour connexion.
    // Les appels /auth/* (login, OTP…) gardent leur 401 pour l'écran.
    if (response.status === 401 && token && !path.startsWith('/auth/')) {
      setSession(null);
      if (
        typeof window !== 'undefined' &&
        !window.location.pathname.startsWith('/connexion')
      ) {
        window.location.assign('/connexion');
      }
    }
    const message = (data as { message?: string } | null)?.message ?? `Erreur ${response.status}`;
    throw new ApiError(response.status, message, data);
  }
  return data as T;
}

// Extrait les secondes d'attente d'une erreur 429 (Retry-After ou body).
export function retryAfterSeconds(err: unknown): number | null {
  if (!(err instanceof ApiError) || err.status !== 429) return null;
  const body = err.body as { retry_after?: number; retryAfter?: number } | undefined;
  const secs = body?.retry_after ?? body?.retryAfter;
  return typeof secs === 'number' && secs > 0 ? secs : 60;
}

export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}

// Télécharge un fichier binaire (reçu PDF…) avec le Bearer token.
// Un <a href> simple n'enverrait pas l'en-tête Authorization → 401 sur la vraie API.
export async function downloadFile(path: string, filename: string): Promise<void> {
  const token = getToken();
  const headers: Record<string, string> = { Accept: '*/*' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { headers });
  if (!res.ok) {
    let message = `Erreur ${res.status}`;
    try {
      const data = (await res.json()) as { message?: string } | null;
      if (data?.message) message = data.message;
    } catch {
      // Réponse non JSON : on garde le message générique.
    }
    throw new ApiError(res.status, message);
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
