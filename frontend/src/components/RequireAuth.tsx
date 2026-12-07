import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { isAuthenticated } from '../lib/auth/session'

/** Garde de route : redirige vers /auth si pas de session Sanctum. */
export function RequireAuth({ children }: { children: ReactNode }) {
  return isAuthenticated() ? children : <Navigate to="/auth" replace />
}
