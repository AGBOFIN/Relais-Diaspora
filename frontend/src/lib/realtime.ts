// Temps réel : Laravel Echo côté client d'un serveur Reverb.
// Le WebSocket ne sert QU'À RECEVOIR — tout envoi passe par POST /api.
// Sans configuration (démo MSW), le module est inerte et les écrans
// se contentent de TanStack Query (refetch au focus + polling léger).
// Import dynamique : pusher-js/laravel-echo ne pèsent rien au chargement initial.
import type EchoType from 'laravel-echo';

const appKey = import.meta.env.VITE_REVERB_APP_KEY as string | undefined;

let echoPromise: Promise<EchoType<'reverb'> | null> | null = null;

export function realtimeEnabled(): boolean {
  return !!appKey;
}

export function getEcho(): Promise<EchoType<'reverb'> | null> {
  if (!appKey || typeof window === 'undefined') return Promise.resolve(null);
  echoPromise ??= (async () => {
    const [{ default: Echo }, { default: Pusher }] = await Promise.all([
      import('laravel-echo'),
      import('pusher-js'),
    ]);
    // pusher-js doit être exposé globalement pour Laravel Echo.
    (window as unknown as { Pusher: typeof Pusher }).Pusher = Pusher;
    return new Echo({
      broadcaster: 'reverb',
      key: appKey,
      wsHost: (import.meta.env.VITE_REVERB_HOST as string) || window.location.hostname,
      wsPort: Number(import.meta.env.VITE_REVERB_PORT ?? 443),
      wssPort: Number(import.meta.env.VITE_REVERB_PORT ?? 443),
      forceTLS: (import.meta.env.VITE_REVERB_SCHEME as string) !== 'http',
      enabledTransports: ['ws', 'wss'],
      authEndpoint: '/api/v1/broadcasting/auth',
    });
  })();
  return echoPromise;
}

export async function leaveAllChannels(): Promise<void> {
  const echo = await echoPromise;
  echo?.disconnect();
  echoPromise = null;
}
