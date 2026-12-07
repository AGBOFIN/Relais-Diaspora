import { useQueryClient } from '@tanstack/react-query'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { logout } from '../lib/auth/logout'
import { getUser } from '../lib/auth/session'

const linkCls = ({ isActive }: { isActive: boolean }) =>
  `min-h-11 px-3 py-2 text-sm font-medium ${isActive ? 'text-slate-900 underline underline-offset-4' : 'text-slate-600 hover:text-slate-900'}`

/** Gabarit authentifié : nav + pseudonyme + déconnexion (purge locale). */
export function AppShell() {
  const user = getUser()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const onLogout = async () => {
    await logout()
    queryClient.clear()
    void navigate('/auth', { replace: true })
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4">
          <Link to="/" className="min-h-11 py-2 text-base font-semibold text-slate-900">
            Relais Diaspora
          </Link>
          <nav className="flex items-center gap-1" aria-label="Navigation principale">
            <NavLink to="/requests" className={linkCls}>
              Demandes
            </NavLink>
            <NavLink to="/missions" className={linkCls}>
              Missions
            </NavLink>
            {user && (
              <span className="ml-2 hidden text-sm text-slate-500 sm:inline">{user.pseudonym}</span>
            )}
            <button
              type="button"
              onClick={() => void onLogout()}
              className="min-h-11 rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              Quitter
            </button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
