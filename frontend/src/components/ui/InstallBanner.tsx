// Bannière « installer l'app » : capte beforeinstallprompt (Android/Chrome),
// proposition discrète, une seule fois par session.
import { useEffect, useState } from 'react';
import { Button } from './Button';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function InstallBanner() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    function onPrompt(e: Event) {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setVisible(true);
    }
    function onInstalled() {
      setVisible(false);
      setDeferred(null);
    }
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (!visible || !deferred) return null;

  return (
    <div
      role="dialog"
      aria-label="Installer l'application"
      className="fixed inset-x-3 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-ligne bg-white/95 px-4 py-3 shadow-[0_10px_35px_-12px_rgb(18_48_42/0.3)] backdrop-blur-xl"
    >
      <p className="text-sm text-encre">
        <strong>Installer Relais Diaspora</strong> pour un accès rapide, même hors connexion.
      </p>
      <div className="flex shrink-0 gap-2">
        <Button
          size="md"
          onClick={() => {
            void deferred.prompt();
            void deferred.userChoice.then(() => {
              setVisible(false);
              setDeferred(null);
            });
          }}
        >
          Installer
        </Button>
        <Button variant="ghost" size="md" onClick={() => setVisible(false)} aria-label="Fermer">
          ✕
        </Button>
      </div>
    </div>
  );
}
