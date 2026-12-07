import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError } from '../lib/api/client'
import { messages, missions, payments } from '../lib/api/endpoints'
import { getUser } from '../lib/auth/session'
import type { DeliveryCode, MissionDetail, MissionStatus, PaymentState } from '../lib/types'

const STEP_LABELS: Record<string, string> = {
  published: 'Publiée',
  attributed: 'Attribuée',
  in_progress: 'Démarrée',
  proof_deposited: 'Preuve déposée',
  on_the_way: 'En route',
  delivered: 'Remise',
  confirmed: 'Confirmée',
}

const PAYMENT_LABELS: Record<PaymentState, string> = {
  initie: 'Initié',
  attente_fonds: 'En attente des fonds',
  sequestre: 'Séquestré',
  verse: 'Versé',
  attente_confirmation: 'En attente de confirmation',
  cloture: 'Clôturé',
  litige: 'Litige',
  rembourse: 'Remboursé',
  echec: 'Échec',
}

const MISSION_STATUS: Record<MissionStatus, string> = {
  attribuee: 'Attribuée',
  en_cours: 'En cours',
  preuve_deposee: 'Preuve déposée',
  en_route: 'En route',
  livree: 'Livrée',
  confirmee: 'Confirmée',
  annulee: 'Annulée',
  litige: 'Litige',
}

const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900'

function MissionHeader({ m }: { m: MissionDetail }) {
  const user = getUser()
  const isProvider = user?.role === 'provider'

  return (
    <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{m.title}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {isProvider ? 'Client' : 'Intervenant'} : {m.counterparty_pseudonym}
            {m.my_role === 'provider' ? ' · vous êtes l’intervenant' : ' · vous êtes le client'}
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
          {MISSION_STATUS[m.status]}
        </span>
      </div>
      {m.payment_state && (
        <p className="mt-3 text-sm text-slate-700">
          Paiement : <span className="font-medium">{PAYMENT_LABELS[m.payment_state]}</span>
          {m.price_xof != null && ` · ${m.price_xof.toLocaleString('fr-FR')} FCFA`}
        </p>
      )}
      {m.address && <p className="mt-1 text-sm text-slate-600">Adresse : {m.address}</p>}
    </header>
  )
}

function StepsTimeline({ m }: { m: MissionDetail }) {
  const isProvider = getUser()?.role === 'provider'
  const queryClient = useQueryClient()
  const [kind, setKind] = useState('in_progress')
  const [note, setNote] = useState('')
  const [proofError, setProofError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const stepMutation = useMutation({
    mutationFn: () => missions.addStep(m.id, kind, note || undefined),
    onSuccess: () => {
      setNote('')
      void queryClient.invalidateQueries({ queryKey: ['missions', m.id] })
    },
  })

  const proofMutation = useMutation({
    mutationFn: (file: File) => missions.uploadProof(m.id, file, note || undefined),
    onSuccess: () => {
      setNote('')
      if (fileRef.current) fileRef.current.value = ''
      void queryClient.invalidateQueries({ queryKey: ['missions', m.id] })
    },
    onError: (e) => setProofError(e instanceof ApiError ? e.message : 'Envoi impossible.'),
  })

  const nextSteps = isProvider
    ? [
        { value: 'in_progress', label: 'Démarrer la mission' },
        { value: 'proof_deposited', label: 'Déclarer une preuve' },
        { value: 'on_the_way', label: 'Être en route' },
        { value: 'delivered', label: 'Marquer livrée' },
        { value: 'confirmed', label: 'Confirmer' },
      ]
    : []

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="mb-3 text-base font-semibold text-slate-900">Avancement</h2>
      <ol className="space-y-2">
        {m.steps.map((s) => (
          <li key={s.id} className="flex items-baseline gap-3 text-sm">
            <span className="text-xs text-slate-400">
              {new Date(s.created_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
            </span>
            <span className="font-medium text-slate-800">{STEP_LABELS[s.kind] ?? s.kind}</span>
            {s.note && <span className="text-slate-500">— {s.note}</span>}
          </li>
        ))}
      </ol>

      {m.proofs.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm text-slate-600">
          {m.proofs.map((p) => (
            <li key={p.id}>
              Preuve {p.mime} ({Math.round(p.size / 1024)} Ko)
              {p.note ? ` — ${p.note}` : ''}
            </li>
          ))}
        </ul>
      )}

      {isProvider && nextSteps.length > 0 && (
        <form
          className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-4"
          onSubmit={(e) => {
            e.preventDefault()
            stepMutation.mutate()
          }}
        >
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="step-kind">Étape</label>
            <select id="step-kind" className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm" value={kind} onChange={(e) => setKind(e.target.value)}>
              {nextSteps.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>
          <div className="min-w-40 flex-1">
            <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="step-note">Note (optionnel)</label>
            <input id="step-note" className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. Marché de Bè atteint" />
          </div>
          <button type="submit" disabled={stepMutation.isPending} className="min-h-11 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50">
            Déclarer
          </button>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="proof-file">Preuve photo</label>
            <input
              id="proof-file"
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="block w-full text-sm text-slate-600 file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:text-sm file:font-medium file:text-slate-700"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) proofMutation.mutate(f)
              }}
            />
          </div>
          {proofError && <p role="alert" className="w-full text-xs text-red-600">{proofError}</p>}
        </form>
      )}
    </section>
  )
}

function DeliverySection({ m }: { m: MissionDetail }) {
  const isClient = getUser()?.role === 'client'
  const isProvider = getUser()?.role === 'provider'
  const queryClient = useQueryClient()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)

  const { data: deliveryCode } = useQuery<DeliveryCode>({
    queryKey: ['delivery-code', m.id],
    queryFn: () => missions.deliveryCode(m.id),
    enabled: isClient && (m.status === 'en_route' || m.status === 'livree' || m.status === 'en_cours'),
    retry: false,
  })

  const verify = useMutation({
    mutationFn: () => missions.verifyDeliveryCode(m.id, code.trim()),
    onSuccess: () => {
      setCode('')
      setError(null)
      void queryClient.invalidateQueries({ queryKey: ['missions', m.id] })
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Code invalide.'),
  })

  if (!isClient && !isProvider) return null

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="mb-2 text-base font-semibold text-slate-900">Remise</h2>
      {isClient && deliveryCode && (
        <p className="text-sm text-slate-700">
          Communiquez ce code à l'intervenant :{' '}
          <span className="font-mono text-lg font-bold tracking-widest text-slate-900">{deliveryCode.code}</span>
        </p>
      )}
      {isClient && !deliveryCode && m.status !== 'confirmee' && (
        <p className="text-sm text-slate-500">Le code de remise apparaîtra quand l'intervenant sera en route.</p>
      )}
      {isProvider && (m.status === 'en_route' || m.status === 'livree') && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            verify.mutate()
          }}
        >
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="delivery-code">Code de remise</label>
            <input
              id="delivery-code"
              className={`${inputCls} w-40 font-mono tracking-widest`}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="RD-0000"
              required
            />
          </div>
          <button type="submit" disabled={verify.isPending} className="min-h-11 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50">
            Valider
          </button>
          {error && <p role="alert" className="w-full text-xs text-red-600">{error}</p>}
        </form>
      )}
    </section>
  )
}

function ReviewSection({ m }: { m: MissionDetail }) {
  const isClient = getUser()?.role === 'client'
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const queryClient = useQueryClient()

  const review = useMutation({
    mutationFn: () => missions.review(m.id, rating, comment || undefined),
    onSuccess: () => {
      setDone(true)
      setError(null)
      void queryClient.invalidateQueries({ queryKey: ['missions'] })
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Avis impossible.'),
  })

  if (!isClient || m.status !== 'confirmee' || done) return null

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="mb-2 text-base font-semibold text-slate-900">Votre avis</h2>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          review.mutate()
        }}
      >
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="rating">Note</label>
          <select id="rating" className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm" value={rating} onChange={(e) => setRating(Number(e.target.value))}>
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>{n} ★</option>
            ))}
          </select>
        </div>
        <div className="min-w-48 flex-1">
          <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="review-comment">Commentaire</label>
          <input id="review-comment" className={inputCls} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} placeholder="Facultatif" />
        </div>
        <button type="submit" disabled={review.isPending} className="min-h-11 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50">
          Envoyer
        </button>
        {error && <p role="alert" className="w-full text-xs text-red-600">{error}</p>}
      </form>
    </section>
  )
}

function ChatSection({ missionId }: { missionId: string }) {
  const user = getUser()
  const isClient = user?.role === 'client'
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  // Envoi REST ; réception par polling React Query (Echo/Reverb branché
  // plus tard — src/lib/realtime/echo.ts est prêt).
  const { data: msgs } = useQuery({
    queryKey: ['messages', missionId],
    queryFn: () => messages.list(missionId),
    refetchInterval: 5000,
  })

  const send = useMutation({
    mutationFn: (text: string) => messages.send(missionId, text),
    onSuccess: () => {
      setBody('')
      setError(null)
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Envoi impossible.'),
  })

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="mb-3 text-base font-semibold text-slate-900">Messages</h2>
      <div className="max-h-80 space-y-2 overflow-y-auto rounded-lg bg-slate-50 p-3">
        {(msgs ?? []).map((msg) => (
          <div key={msg.id} className={`flex ${msg.is_mine ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${
                msg.masked
                  ? 'border border-amber-300 bg-amber-50 text-amber-800'
                  : msg.is_mine
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-800 ring-1 ring-slate-200'
              }`}
            >
              {!msg.is_mine && (
                <p className="mb-0.5 text-xs font-medium text-slate-500">{msg.sender_pseudonym}</p>
              )}
              <p className="whitespace-pre-wrap">{msg.body}</p>
              <p className={`mt-0.5 text-[10px] ${msg.is_mine ? 'text-slate-300' : 'text-slate-400'}`}>
                {new Date(msg.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </div>
        ))}
        {(msgs ?? []).length === 0 && (
          <p className="text-center text-xs text-slate-400">Aucun message — commencez la conversation.</p>
        )}
        <div ref={bottomRef} />
      </div>

      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          const text = body.trim()
          if (text) send.mutate(text)
        }}
      >
        <label htmlFor="chat-input" className="sr-only">
          Votre message
        </label>
        <input
          id="chat-input"
          className={inputCls}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={2000}
          placeholder={isClient ? 'Écrire au prestataire…' : 'Écrire au client…'}
        />
        <button
          type="submit"
          disabled={send.isPending || !body.trim()}
          className="min-h-11 shrink-0 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          Envoyer
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
          {error.includes('coordonnées') && ' — les coordonnées sont interdites sur la plateforme.'}
        </p>
      )}
    </section>
  )
}

export function MissionDetailPage() {
  const { id = '' } = useParams()

  const { data: mission, isLoading, error } = useQuery({
    queryKey: ['missions', id],
    queryFn: () => missions.get(id),
  })

  const { data: payment } = useQuery({
    queryKey: ['payments', id],
    queryFn: () => payments.get(id),
    retry: false,
  })

  if (isLoading) return <p className="text-sm text-slate-500">Chargement…</p>
  if (error instanceof ApiError) {
    return (
      <div>
        <Link to="/missions" className="text-sm text-slate-600 underline-offset-2 hover:underline">← Missions</Link>
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error.status === 404 ? 'Mission introuvable.' : error.message}
        </p>
      </div>
    )
  }
  if (!mission) return null

  return (
    <section className="space-y-4">
      <Link to="/missions" className="text-sm text-slate-600 underline-offset-2 hover:underline">
        ← Missions
      </Link>
      <MissionHeader m={mission} />
      <StepsTimeline m={mission} />
      <DeliverySection m={mission} />
      <ReviewSection m={mission} />
      <ChatSection missionId={mission.id} />
      {payment && (
        <p className="text-xs text-slate-400">
          Paiement {payment.reference} — {PAYMENT_LABELS[payment.state]}
        </p>
      )}
    </section>
  )
}
