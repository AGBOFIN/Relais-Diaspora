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
      className="fixed inset-x-0 bottom-16 z-50 mx-auto flex w-full max-w-lg items-center justify-between gap-3 border-t border-or/50 bg-white px-4 py-3 shadow-lg"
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
