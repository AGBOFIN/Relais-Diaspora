import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { useNavigate } from 'react-router-dom'
import { ApiError } from '../lib/api/client'
import { auth } from '../lib/api/endpoints'
import { saveSession } from '../lib/auth/session'
import type { AuthChallenge } from '../lib/types'

type Mode = 'login' | 'register'

const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900'
const btnCls =
  'min-h-11 w-full rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900'
const labelCls = 'mb-1 block text-sm font-medium text-slate-700'

function Field({
  label,
  error,
  children,
}: {
  label: string
  error?: string[]
  children: ReactElement
}) {
  // Le <label> englobe le contrôle : association implicite (a11y + tests).
  return (
    <div>
      <label className={`block ${labelCls}`}>
        {label}
        {children}
      </label>
      {error?.map((e) => (
        <p key={e} className="mt-1 text-xs text-red-600">
          {e}
        </p>
      ))}
    </div>
  )
}

/** Erreurs 422 par champ (contrat) + message global. */
function useFormErrors() {
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [global, setGlobal] = useState<string | null>(null)
  const capture = (e: unknown) => {
    if (e instanceof ApiError) {
      setErrors(e.errors ?? {})
      setGlobal(e.errors ? null : e.message)
    } else {
      setErrors({})
      setGlobal('Une erreur est survenue. Réessayez.')
    }
  }
  return { errors, global, capture, reset: () => { setErrors({}); setGlobal(null) } }
}

export function AuthPage() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('login')
  const [challenge, setChallenge] = useState<AuthChallenge | null>(null)
  const [code, setCode] = useState('')
  const { errors, global, capture, reset } = useFormErrors()

  const startMutation = useMutation({
    mutationFn: (body: Record<string, string | boolean>) =>
      mode === 'login'
        ? auth.login(String(body.email), String(body.password))
        : auth.register({
            pseudonym: String(body.pseudonym),
            email: String(body.email),
            password: String(body.password),
            password_confirmation: String(body.password_confirmation),
            consent: body.consent === 'on' || body.consent === true,
            role_hint: String(body.role_hint ?? ''),
          }),
    onSuccess: (c) => {
      setChallenge(c)
      setCode('')
      reset()
    },
    onError: capture,
  })

  const verifyMutation = useMutation({
    mutationFn: () => auth.verifyOtp(challenge!.challenge_id, code.trim()),
    onSuccess: (session) => {
      saveSession(session)
      void navigate('/', { replace: true })
    },
    onError: capture,
  })

  const resendMutation = useMutation({
    mutationFn: () => auth.resendOtp(challenge!.challenge_id),
    onSuccess: (c) => setChallenge(c),
    onError: capture,
  })

  // ---- Étape 2 : saisie du code OTP ----
  if (challenge) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <form
          className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          onSubmit={(e) => {
            e.preventDefault()
            verifyMutation.mutate()
          }}
        >
          <h1 className="mb-1 text-xl font-semibold text-slate-900">Vérifiez votre identité</h1>
          <p className="mb-4 text-sm text-slate-600">
            Code envoyé à <span className="font-medium">{challenge.otp_sent_to_hint}</span>
            {challenge.simulated_code && (
              <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800">
                démo : {challenge.simulated_code}
              </span>
            )}
          </p>

          <Field label="Code à 6 chiffres" error={errors.code}>
            <input
              className={`${inputCls} text-center text-lg tracking-[0.4em]`}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder="••••••"
            />
          </Field>

          {global && (
            <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {global}
            </p>
          )}
          {errors.message && (
            <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {errors.message.join(' ')}
            </p>
          )}

          <button
            type="submit"
            className={`${btnCls} mt-4`}
            disabled={verifyMutation.isPending || code.length !== 6}
          >
            {verifyMutation.isPending ? 'Vérification…' : 'Valider'}
          </button>

          <div className="mt-3 flex items-center justify-between text-sm">
            <button
              type="button"
              className="min-h-11 text-slate-600 underline-offset-2 hover:underline"
              onClick={() => resendMutation.mutate()}
              disabled={resendMutation.isPending}
            >
              Renvoyer le code
            </button>
            <button
              type="button"
              className="min-h-11 text-slate-600 underline-offset-2 hover:underline"
              onClick={() => {
                setChallenge(null)
                reset()
              }}
            >
              Retour
            </button>
          </div>
        </form>
      </main>
    )
  }

  // ---- Étape 1 : identifiants ----
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <form
        className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        onSubmit={(e) => {
          e.preventDefault()
          const fd = new FormData(e.currentTarget)
          const body: Record<string, string | boolean> = {}
          fd.forEach((v, k) => {
            body[k] = v === 'on' ? true : String(v)
          })
          startMutation.mutate(body)
        }}
      >
        <h1 className="mb-4 text-xl font-semibold text-slate-900">
          {mode === 'login' ? 'Connexion' : 'Créer un compte'}
        </h1>

        {mode === 'register' && (
          <div className="mb-3">
            <Field label="Pseudonyme" error={errors.pseudonym}>
              <input name="pseudonym" className={inputCls} required minLength={3} placeholder="Kofi" />
            </Field>
          </div>
        )}

        <div className="mb-3">
          <Field label="E-mail" error={errors.email}>
            <input name="email" type="email" className={inputCls} required placeholder="vous@exemple.com" />
          </Field>
        </div>

        <div className="mb-3">
          <Field label="Mot de passe" error={errors.password}>
            <input
              name="password"
              type="password"
              className={inputCls}
              required
              minLength={8}
              placeholder="8 caractères minimum"
            />
          </Field>
        </div>

        {mode === 'register' && (
          <>
            <div className="mb-3">
              <Field label="Confirmation du mot de passe" error={errors.password_confirmation}>
                <input name="password_confirmation" type="password" className={inputCls} required minLength={8} />
              </Field>
            </div>
            <div className="mb-3">
              <label className="flex items-start gap-2 text-sm text-slate-700">
                <input name="consent" type="checkbox" className="mt-1 h-4 w-4" required />
                <span>
                  J'accepte la politique d'utilisation et la protection de mes données.
                  {errors.consent && <span className="block text-xs text-red-600">{errors.consent[0]}</span>}
                </span>
              </label>
            </div>
            <div className="mb-3">
              <Field label="Profil (optionnel)" error={errors.role_hint}>
                <select name="role_hint" className={inputCls} defaultValue="">
                  <option value="">Client (défaut)</option>
                  <option value="provider">Intervenant (livreur, prestataire, gardien)</option>
                </select>
              </Field>
            </div>
          </>
        )}

        {global && (
          <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {global}
          </p>
        )}

        <button type="submit" className={btnCls} disabled={startMutation.isPending}>
          {startMutation.isPending ? 'Envoi…' : mode === 'login' ? 'Recevoir le code' : 'Créer le compte'}
        </button>

        <p className="mt-4 text-center text-sm text-slate-600">
          {mode === 'login' ? 'Pas encore de compte ? ' : 'Déjà inscrit ? '}
          <button
            type="button"
            className="min-h-11 font-medium text-slate-900 underline-offset-2 hover:underline"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login')
              reset()
            }}
          >
            {mode === 'login' ? 'Créer un compte' : 'Se connecter'}
          </button>
        </p>
      </form>
    </main>
  )
}
