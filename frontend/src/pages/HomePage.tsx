import { Link } from 'react-router-dom'
import { getUser } from '../lib/auth/session'

export function HomePage() {
  const user = getUser()
  return (
    <section className="space-y-4">
      <h1 className="text-xl font-semibold text-slate-900">
        Bonjour{user ? `, ${user.pseudonym}` : ''}
      </h1>
      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          to="/requests"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
        >
          <h2 className="font-medium text-slate-900">Demandes</h2>
          <p className="mt-1 text-sm text-slate-500">
            {user?.role === 'client'
              ? 'Publiez et suivez vos demandes de services.'
              : 'Parcourez les demandes ouvertes et proposez vos services.'}
          </p>
        </Link>
        <Link
          to="/missions"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
        >
          <h2 className="font-medium text-slate-900">Missions</h2>
          <p className="mt-1 text-sm text-slate-500">
            Avancement, preuves, paiement, code de remise et discussion.
          </p>
        </Link>
      </div>
    </section>
  )
}
