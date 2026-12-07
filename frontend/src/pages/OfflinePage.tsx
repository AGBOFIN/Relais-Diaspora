import { useOnlineStatus } from '../hooks/useOnlineStatus'

/**
 * Page dédiée affichée hors connexion quand aucune donnée locale
 * n'est disponible. En pratique le routeur reste monté (les missions
 * en cache IndexedDB restent consultables) : cette page sert de
 * repli explicite, routable sur /offline et testable en e2e.
 */
export function OfflinePage() {
  const online = useOnlineStatus()
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 px-6 text-center">
      <h1 className="text-2xl font-semibold text-slate-900">Vous êtes hors connexion</h1>
      <p className="max-w-md text-slate-600">
        {online
          ? 'Connexion rétablie.'
          : 'Certaines missions déjà consultées restent accessibles depuis ce appareil. Réessayez dans un instant.'}
      </p>
      {!online && (
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-11 rounded-lg bg-slate-900 px-5 text-sm font-semibold text-white hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
        >
          Réessayer
        </button>
      )}
    </main>
  )
}
