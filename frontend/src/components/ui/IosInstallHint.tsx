// Aide « Sur l'écran d'accueil » réservée à iOS Safari hors mode standalone.
// Android/Chrome → InstallBanner (beforeinstallprompt). Une fois fermée,
// la préférence est mémorisée dans localStorage.
import { useState } from 'react';
import { IconShare } from './icons';

const DISMISS_KEY = 'rd-ios-install-dismissed';

function isIos(): boolean {
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  // iPadOS ≥ 13 se présente comme un Mac avec écran tactile.
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function shouldShow(): boolean {
  try {
    return isIos() && !isStandalone() && localStorage.getItem(DISMISS_KEY) !== '1';
  } catch {
    return false; // localStorage indisponible (mode privé)
  }
}

export function IosInstallHint() {
  // Initialisation paresseuse : navigator/localStorage sont disponibles
  // dès le premier rendu (SPA sans SSR) — pas besoin d'effet.
  const [visible, setVisible] = useState(shouldShow);

  if (!visible) return null;

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* ignore */
    }
    setVisible(false);
  }

  return (
    <div
      role="dialog"
      aria-label="Ajouter l'application à l'écran d'accueil"
      className="fixed inset-x-3 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-ligne bg-white/95 p-3 shadow-[0_10px_35px_-12px_rgb(18_48_42/0.3)] backdrop-blur-xl"
    >
      <span
        aria-hidden="true"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-doux text-orange-fonce"
      >
        <IconShare className="h-5 w-5" />
      </span>
      <p className="flex-1 text-[13px] leading-snug text-encre">
        Ajoutez Relais Diaspora à votre écran d'accueil : dans Safari, touchez{' '}
        <strong>Partager</strong> puis <strong>« Sur l'écran d'accueil »</strong>.
      </p>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Fermer l'aide d'installation"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-gris-clair transition-colors hover:bg-creme hover:text-encre"
      >
        ✕
      </button>
    </div>
  );
}
