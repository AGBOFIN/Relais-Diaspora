import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ApiError, fieldErrors } from '../lib/api/client'
import { requests } from '../lib/api/endpoints'
import type { RequestDetails, RequestType } from '../lib/types'

const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900'
const labelCls = 'mb-1 block text-sm font-medium text-slate-700'

const TYPES: { value: RequestType; label: string }[] = [
  { value: 'course', label: 'Courses / achats' },
  { value: 'service', label: 'Service à domicile' },
  { value: 'maison', label: 'Garde de maison' },
  { value: 'construction', label: 'Construction / rénovation' },
]

/** POST /requests — champs variables `details` selon le type. */
export function NewRequestPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [type, setType] = useState<RequestType>('course')
  const [items, setItems] = useState('')
  const [tasks, setTasks] = useState('')
  const [milestones, setMilestones] = useState('')
  const [error, setError] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: requests.create,
    onSuccess: (r) => {
      void queryClient.invalidateQueries({ queryKey: ['requests'] })
      void navigate(`/requests/${r.id}`, { replace: true })
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Erreur inattendue.'),
  })

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    const fd = new FormData(e.currentTarget)
    const details: RequestDetails = {}

    if (type === 'course' || type === 'service') {
      details.items = items
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((label) => ({ label, quantity: 1 }))
    }
    if (type === 'maison') {
      details.tasks = tasks.split('\n').map((t) => t.trim()).filter(Boolean)
      details.report_with_photos = true
    }
    if (type === 'construction') {
      details.milestones = milestones
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => {
          const [label, amount] = l.split(':').map((s) => s.trim())
          return { label: label ?? '', amount_xof: Number(amount) || 0 }
        })
      details.photos_dated = true
    }

    const budget = String(fd.get('budget_cap_xof') ?? '').trim()
    mutation.mutate({
      type,
      title: String(fd.get('title')),
      description: String(fd.get('description') ?? '') || null,
      budget_cap_xof: budget ? Number(budget) : null,
      location: String(fd.get('location') ?? '') || null,
      deadline_at: String(fd.get('deadline_at') ?? '') || null,
      details,
    })
  }

  return (
    <section className="mx-auto max-w-lg">
      <h1 className="mb-4 text-xl font-semibold text-slate-900">Nouvelle demande</h1>
      <form onSubmit={submit} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <label className={labelCls} htmlFor="type">Type de demande</label>
          <select
            id="type"
            className={inputCls}
            value={type}
            onChange={(e) => setType(e.target.value as RequestType)}
          >
            {TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelCls} htmlFor="title">Titre</label>
          <input id="title" name="title" className={inputCls} required minLength={3} placeholder="Courses au marché" />
          {fieldErrors(mutation.error, 'title').map((e) => (
            <p key={e} className="mt-1 text-xs text-red-600">{e}</p>
          ))}
        </div>

        <div>
          <label className={labelCls} htmlFor="description">Description</label>
          <textarea id="description" name="description" rows={3} className={inputCls} placeholder="Détails utiles pour l'intervenant…" />
          {/* 422 « coordonnées interdites » (LOT 4B) */}
          {fieldErrors(mutation.error, 'description').map((e) => (
            <p key={e} role="alert" className="mt-1 text-xs text-red-600">{e}</p>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls} htmlFor="budget_cap_xof">Budget max (FCFA)</label>
            <input id="budget_cap_xof" name="budget_cap_xof" type="number" min={0} className={inputCls} placeholder="15000" />
          </div>
          <div>
            <label className={labelCls} htmlFor="deadline_at">Échéance</label>
            <input id="deadline_at" name="deadline_at" type="date" className={inputCls} />
          </div>
        </div>

        <div>
          <label className={labelCls} htmlFor="location">Lieu</label>
          <input id="location" name="location" className={inputCls} placeholder="Marché de Bè, Lomé" />
          {fieldErrors(mutation.error, 'location').map((e) => (
            <p key={e} className="mt-1 text-xs text-red-600">{e}</p>
          ))}
        </div>

        {(type === 'course' || type === 'service') && (
          <div>
            <label className={labelCls} htmlFor="items">Articles (un par ligne)</label>
            <textarea id="items" rows={3} className={inputCls} value={items} onChange={(e) => setItems(e.target.value)} placeholder={'Riz 5 kg\nHuile'} />
          </div>
        )}
        {type === 'maison' && (
          <div>
            <label className={labelCls} htmlFor="tasks">Tâches (une par ligne)</label>
            <textarea id="tasks" rows={3} className={inputCls} value={tasks} onChange={(e) => setTasks(e.target.value)} placeholder="Arroser le jardin" />
          </div>
        )}
        {type === 'construction' && (
          <div>
            <label className={labelCls} htmlFor="milestones">Jalons (« libellé : montant », un par ligne)</label>
            <textarea id="milestones" rows={3} className={inputCls} value={milestones} onChange={(e) => setMilestones(e.target.value)} placeholder={'Préparation : 40000'} />
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        )}

        <button
          type="submit"
          disabled={mutation.isPending}
          className="min-h-11 w-full rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
        >
          {mutation.isPending ? 'Publication…' : 'Publier la demande'}
        </button>
      </form>
    </section>
  )
}
