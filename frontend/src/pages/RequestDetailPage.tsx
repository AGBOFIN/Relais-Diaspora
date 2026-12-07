import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError } from '../lib/api/client'
import { requests } from '../lib/api/endpoints'
import { getUser } from '../lib/auth/session'
import type { Offer } from '../lib/types'

const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900'

function OfferCard({ offer, requestId, isOwner }: { offer: Offer; requestId: string; isOwner: boolean }) {
  const queryClient = useQueryClient()
  const choose = useMutation({
    mutationFn: () => requests.chooseOffer(requestId, offer.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['requests'] })
      void queryClient.invalidateQueries({ queryKey: ['missions'] })
    },
  })

  return (
    <li className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3">
      <div>
        <p className="text-sm font-medium text-slate-900">
          {offer.provider_pseudonym}
          {offer.provider_rating != null && (
            <span className="ml-2 text-xs text-slate-500">★ {offer.provider_rating.toFixed(1)}</span>
          )}
        </p>
        <p className="text-xs text-slate-500">sous {offer.delay_hours} h</p>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-sm font-semibold text-slate-900">
          {offer.price_xof.toLocaleString('fr-FR')} FCFA
        </span>
        {isOwner && offer.status === 'proposed' && (
          <button
            type="button"
            onClick={() => choose.mutate()}
            disabled={choose.isPending}
            className="min-h-11 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            Choisir
          </button>
        )}
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{offer.status}</span>
      </div>
    </li>
  )
}

function OfferForm({ requestId }: { requestId: string }) {
  const queryClient = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const mutation = useMutation({
    mutationFn: (body: { price_xof: number; delay_hours: number }) => requests.createOffer(requestId, body),
    onSuccess: () => {
      setError(null)
      void queryClient.invalidateQueries({ queryKey: ['offers', requestId] })
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Erreur inattendue.'),
  })

  return (
    <form
      className="mt-3 flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        mutation.mutate({
          price_xof: Number(fd.get('price_xof')),
          delay_hours: Number(fd.get('delay_hours')),
        })
      }}
    >
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="price">Prix (FCFA)</label>
        <input id="price" name="price_xof" type="number" min={1} required className={`${inputCls} w-32`} placeholder="12000" />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="delay">Délai (h)</label>
        <input id="delay" name="delay_hours" type="number" min={1} required className={`${inputCls} w-24`} placeholder="6" />
      </div>
      <button
        type="submit"
        disabled={mutation.isPending}
        className="min-h-11 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
      >
        Proposer
      </button>
      {error && <p role="alert" className="w-full text-xs text-red-600">{error}</p>}
    </form>
  )
}

export function RequestDetailPage() {
  const { id = '' } = useParams()
  const user = getUser()
  const isClient = user?.role === 'client'
  const isProvider = user?.role === 'provider'

  const { data: request, isLoading, error } = useQuery({
    queryKey: ['requests', id],
    queryFn: () => requests.get(id),
  })
  const { data: offers } = useQuery({
    queryKey: ['offers', id],
    queryFn: () => requests.offers(id),
    enabled: !!request,
  })

  if (isLoading) return <p className="text-sm text-slate-500">Chargement…</p>
  if (error instanceof ApiError) {
    return (
      <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
        {error.status === 404 ? 'Demande introuvable.' : error.message}
      </p>
    )
  }
  if (!request) return null

  const isOwner = isClient // le client voit « ses » demandes dans la liste

  return (
    <section className="space-y-4">
      <Link to="/requests" className="text-sm text-slate-600 underline-offset-2 hover:underline">
        ← Demandes
      </Link>

      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-xl font-semibold text-slate-900">{request.title}</h1>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
            {request.status}
          </span>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          par {request.client_pseudonym}
          {request.location ? ` · ${request.location}` : ''}
          {request.deadline_at ? ` · avant le ${new Date(request.deadline_at).toLocaleDateString('fr-FR')}` : ''}
        </p>
        {request.description && <p className="mt-3 text-sm text-slate-700">{request.description}</p>}
        {request.budget_cap_xof != null && (
          <p className="mt-2 text-sm font-medium text-slate-900">
            Budget : ≤ {request.budget_cap_xof.toLocaleString('fr-FR')} FCFA
          </p>
        )}
        {request.details?.items && request.details.items.length > 0 && (
          <ul className="mt-3 list-disc pl-5 text-sm text-slate-700">
            {request.details.items.map((it, i) => (
              <li key={i}>{it.label}{it.quantity > 1 ? ` ×${it.quantity}` : ''}</li>
            ))}
          </ul>
        )}
      </article>

      <section>
        <h2 className="mb-2 text-base font-semibold text-slate-900">Offres</h2>
        <ul className="space-y-2">
          {(offers ?? []).map((o) => (
            <OfferCard key={o.id} offer={o} requestId={request.id} isOwner={isOwner && request.status === 'published'} />
          ))}
          {(offers ?? []).length === 0 && (
            <li className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">
              Aucune offre pour le moment.
            </li>
          )}
        </ul>

        {isProvider && request.status === 'published' && <OfferForm requestId={request.id} />}
      </section>
    </section>
  )
}
