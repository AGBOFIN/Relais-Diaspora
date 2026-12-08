import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from './api';
import { clearOfflineData } from './offline';
import { getSession, setSession, subscribeSession } from './session';
import type { AuthChallenge, Session, User } from './types';

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<AuthChallenge>;
  register: (input: RegisterInput) => Promise<AuthChallenge>;
  verifyOtp: (challengeId: string, code: string) => Promise<Session>;
  resendOtp: (challengeId: string) => Promise<AuthChallenge>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

export interface RegisterInput {
  pseudonym: string;
  email: string;
  phone?: string;
  password: string;
  password_confirmation: string;
  consent: boolean;
  role_hint?: 'client' | 'provider';
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  // useSyncExternalStore : la session (module-level) notifie React à chaque
  // setSession → user/isAuthenticated restent toujours à jour.
  const session = useSyncExternalStore(subscribeSession, getSession, getSession);
  const qc = useQueryClient();

  // Revalidation au démarrage : la session persistée (sessionStorage) est
  // vérifiée via /auth/me. Un 401/403 la purge ; une erreur réseau
  // (hors ligne) la conserve pour la lecture du cache.
  useEffect(() => {
    if (!getSession()) return;
    void api<User>('/auth/me')
      .then((user) => {
        const s = getSession();
        if (s) setSession({ ...s, user });
      })
      .catch((e) => {
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
          setSession(null);
        }
      });
    // Une seule fois au montage : la session est lue directement.
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    return api<AuthChallenge>('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    return api<AuthChallenge>('/auth/register', { method: 'POST', body: input });
  }, []);

  const verifyOtp = useCallback(
    async (challengeId: string, code: string) => {
      const session = await api<Session>('/auth/otp/verify', {
        method: 'POST',
        body: { challenge_id: challengeId, code },
      });
      setSession(session);
      // Nouvelle session : le cache React Query peut contenir les données
      // d'un compte précédent (même clé ['missions', id]) — on le purge.
      qc.clear();
      return session;
    },
    [qc],
  );

  const resendOtp = useCallback(async (challengeId: string) => {
    return api<AuthChallenge>('/auth/otp/resend', {
      method: 'POST',
      body: { challenge_id: challengeId },
    });
  }, []);

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } finally {
      setSession(null);
      qc.clear();
      // Vie privée : les missions en cache et la file hors-ligne
      // appartiennent au compte — on les purge à la déconnexion.
      await clearOfflineData().catch(() => {});
    }
  }, [qc]);

  const refreshUser = useCallback(async () => {
    if (!getSession()) return;
    const user = await api<User>('/auth/me');
    const session = getSession();
    if (session) setSession({ ...session, user });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      isAuthenticated: !!session,
      login,
      register,
      verifyOtp,
      resendOtp,
      logout,
      refreshUser,
    }),
    [session, login, register, verifyOtp, resendOtp, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans <AuthProvider>');
  return ctx;
}
