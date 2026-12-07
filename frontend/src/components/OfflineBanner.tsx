import { useOnlineStatus } from '../hooks/useOnlineStatus'

/**
 * Bandeau « hors connexion » — visible en permanence tant que le
 * navigateur est hors ligne. aria-live pour les lecteurs d'écran.
 */
export function OfflineBanner() {
  const online = useOnlineStatus()
  if (online) return null
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-0 z-50 bg-amber-500 px-4 py-2 text-center text-sm font-medium text-slate-900"
    >
      Vous êtes hors connexion — les missions déjà consultées restent
      accessibles, les actions seront rejouées au retour du réseau.
    </div>
  )
}
