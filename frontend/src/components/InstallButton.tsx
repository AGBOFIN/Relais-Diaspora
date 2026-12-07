import { useEffect, useState } from 'react';
import { Button } from './ui/Button';
import { IconDownload, IconShare } from './ui/icons';

// Bouton « Installer l'app » : utilise beforeinstallprompt quand le
// navigateur le permet (Chrome/Edge/Android), guide manuel sur iOS
// (Safari n'expose pas l'événement). Masqué si déjà installée.
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function InstallButton({ className = '' }: { className?: string }) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [hidden, setHidden] = useState(false);
  // iOS Safari n'expose pas beforeinstallprompt : on guide manuellement.
  const [iosHint] = useState(() => {
    const isIos =
      /iphone|ipad|ipod/i.test(navigator.userAgent) &&
      !(window as unknown as { MSStream?: unknown }).MSStream;
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    return isIos && !standalone;
  });

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setHidden(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (hidden || (!deferred && !iosHint)) return null;

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    if (outcome === 'accepted') setDeferred(null);
  }

  if (iosHint && !deferred) {
    return (
      <p className={`rounded-xl bg-creme px-4 py-3 text-center text-xs text-gris ${className}`}>
        <IconShare className="mr-1 inline h-4 w-4 align-[-2px]" /> Pour installer : bouton{' '}
        <strong>Partager</strong> de Safari → « Sur l'écran d'accueil ».
      </p>
    );
  }

  return (
    <Button variant="secondary" className={className} onClick={() => void install()}>
      <IconDownload className="mr-1 inline h-4 w-4 align-[-2px]" /> Installer l'application
    </Button>
  );
}
