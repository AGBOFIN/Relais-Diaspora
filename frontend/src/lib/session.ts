// Session persistée en sessionStorage : survit au rechargement (F5)
// mais pas à la fermeture de l'onglet, et jamais en localStorage
// (pas de credential durable). Au démarrage, /auth/me revalide le
// jeton — un 401 purge la session ; hors ligne, la session en cache
// reste utilisable pour la lecture des missions mises en cache.
import type { Session, User } from './types';

const STORAGE_KEY = 'relais-diaspora.session';

function storage(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

function load(): Session | null {
  const raw = storage()?.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Session | null;
    return parsed?.token && parsed?.user ? parsed : null;
  } catch {
    return null;
  }
}

let session: Session | null = load();
const listeners = new Set<() => void>();

export function getSession(): Session | null {
  return session;
}

export function getToken(): string | null {
  return session?.token ?? null;
}

export function getUser(): User | null {
  return session?.user ?? null;
}

export function setSession(next: Session | null): void {
  session = next;
  try {
    if (next) storage()?.setItem(STORAGE_KEY, JSON.stringify(next));
    else storage()?.removeItem(STORAGE_KEY);
  } catch {
    // Stockage indisponible (navigation privée stricte) : session mémoire seule.
  }
  listeners.forEach((l) => l());
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
