// Session en MÉMOIRE uniquement : jamais dans localStorage (règle de sécurité).
// Au rechargement de page, l'utilisateur se reconnecte (OTP rapide en démo).
import type { Session, User } from './types';

let session: Session | null = null;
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
  listeners.forEach((l) => l());
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
