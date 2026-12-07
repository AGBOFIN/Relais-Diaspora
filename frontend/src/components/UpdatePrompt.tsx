import { useEffect, useState } from 'react'
import { applyUpdate, initPwaRegister, onNeedRefresh } from '../lib/pwa/register'

/**
 * Toast de mise à jour (registerType 'prompt') : quand une nouvelle
 * version est déployée, l'utilisateur choisit de recharger — jamais
 * de reload silencieux en pleine saisie.
 */
export function UpdatePrompt() {
  const [needRefresh, setNeedRefresh] = useState(false)

  useEffect(() => {
    initPwaRegister()
    return onNeedRefresh(() => setNeedRefresh(true))
  }, [])

  if (!needRefresh) return null

  return (
    <div
      role="alert"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-center justify-between gap-4 rounded-xl bg-slate-900 px-4 py-3 text-white shadow-lg"
    >
      <p className="text-sm">Une nouvelle version est disponible.</p>
      <button
        type="button"
        onClick={() => void applyUpdate()}
        className="min-h-11 shrink-0 rounded-lg bg-white px-4 text-sm font-semibold text-slate-900 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        Mettre à jour
      </button>
    </div>
  )
}
