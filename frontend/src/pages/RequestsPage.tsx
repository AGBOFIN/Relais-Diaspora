import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ApiError } from '../lib/api/client'
import { requests } from '../lib/api/endpoints'
import { getUser } from '../lib/auth/session'
import type { RequestStatus, RequestType } from '../lib/types'

const TYPE_LABELS: Record<RequestType, string> = {
  course: 'Courses',
  service: 'Service',
  maison: 'Maison',
  construction: 'Construction',
}

const STATUS_LABELS: Record<RequestStatus, string> = {
  published: 'Publiée',
  attributed: 'Attribuée',
  in_progress: 'En cours',
  closed: 'Clôturée',
  cancelled: 'Annulée',
}

export function RequestsPage() {
  const user = getUser()
  const isClient = user?.role === 'client'

  const { data, isLoading, error } = useQuery({
    queryKey: ['requests', user?.role],
    queryFn: () => requests.list(),
  })

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-900">
          {isClient ? 'Mes demandes' : 'Demandes ouvertes'}
        </h1>
        {isClient && (
          <Link
            to="/requests/new"
            className="min-h-11 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            Nouvelle demande
          </Link>
        )}
      </div>

      {isLoading && <p className="text-sm text-slate-500">Chargement…</p>}
      {error instanceof ApiError && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error.message}
        </p>
      )}

      <ul className="space-y-3">
        {(data ?? []).map((r) => (
          <li key={r.id}>
            <Link
              to={`/requests/${r.id}`}
              className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-medium text-slate-900">{r.title}</h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {TYPE_LABELS[r.type]} · par {r.client_pseudonym}
                    {r.location ? ` · ${r.location}` : ''}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1 text-right">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                    {STATUS_LABELS[r.status]}
                  </span>
                  {r.budget_cap_xof != null && (
                    <span className="text-sm font-semibold text-slate-900">
                      ≤ {r.budget_cap_xof.toLocaleString('fr-FR')} FCFA
                    </span>
                  )}
                </div>
              </div>
            </Link>
          </li>
        ))}
        {!isLoading && (data ?? []).length === 0 && (
          <li className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            Aucune demande pour le moment.
          </li>
        )}
      </ul>
    </section>
  )
}
