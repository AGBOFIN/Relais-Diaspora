import type { ReactNode } from 'react';

// États vides / erreur réseau : toujours une action de sortie.
export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-ligne bg-white/60 px-6 py-10 text-center">
      <p className="font-display text-lg font-bold text-encre">{title}</p>
      {message && <p className="text-sm text-gris">{message}</p>}
      {action}
    </div>
  );
}

export function ErrorState({
  message = 'Une erreur est survenue.',
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-2xl bg-red-50 px-6 py-8 text-center"
    >
      <p className="font-semibold text-red-800">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-11 rounded-xl border border-red-700 px-4 text-sm font-semibold text-red-800 hover:bg-red-100"
        >
          Réessayer
        </button>
      )}
    </div>
  );
}

export function OfflineBanner() {
  return (
    <div
      role="status"
      className="sticky top-14 z-30 border-b border-or/50 bg-or/15 px-4 py-2 text-center text-sm font-medium text-encre"
    >
      Hors connexion — les missions consultées restent lisibles, vos actions seront envoyées au
      retour du réseau.
    </div>
  );
}
