import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ApiError } from '../lib/api/client'
import { missions } from '../lib/api/endpoints'
import { getUser } from '../lib/auth/session'
import type { MissionStatus } from '../lib/types'

const STATUS_LABELS: Record<MissionStatus, string> = {
  attribuee: 'Attribuée',
  en_cours: 'En cours',
  preuve_deposee: 'Preuve déposée',
  en_route: 'En route',
  livree: 'Livrée',
  confirmee: 'Confirmée',
  annulee: 'Annulée',
  litige: 'Litige',
}

export function MissionsPage() {
  const user = getUser()
  const role = user?.role === 'provider' ? 'provider' : 'client'

  const { data, isLoading, error } = useQuery({
    queryKey: ['missions', role],
    queryFn: () => missions.list({ role }),
  })

  return (
    <section>
      <h1 className="mb-4 text-xl font-semibold text-slate-900">
        {role === 'provider' ? 'Mes interventions' : 'Mes missions'}
      </h1>

      {isLoading && <p className="text-sm text-slate-500">Chargement…</p>}
      {error instanceof ApiError && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error.message}
        </p>
      )}

      <ul className="space-y-3">
        {(data ?? []).map((m) => (
          <li key={m.id}>
            <Link
              to={`/missions/${m.id}`}
              className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-medium text-slate-900">{m.title}</h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    avec {m.counterparty_pseudonym} · {m.type}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                    {STATUS_LABELS[m.status]}
                  </span>
                  {m.price_xof != null && (
                    <span className="text-sm font-semibold text-slate-900">
                      {m.price_xof.toLocaleString('fr-FR')} FCFA
                    </span>
                  )}
                </div>
              </div>
            </Link>
          </li>
        ))}
        {!isLoading && (data ?? []).length === 0 && (
          <li className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            Aucune mission pour le moment.
          </li>
        )}
      </ul>
    </section>
  )
}
