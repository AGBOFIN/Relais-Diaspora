// Temps réel : Laravel Echo côté client d'un serveur Reverb.
// Le WebSocket ne sert QU'À RECEVOIR — tout envoi passe par POST /api.
// Sans configuration (démo MSW), le module est inerte et les écrans
// se contentent de TanStack Query (refetch au focus + polling léger).
// Import dynamique : pusher-js/laravel-echo ne pèsent rien au chargement initial.
import type EchoType from 'laravel-echo';
import { getToken } from './session';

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
    // Sans port explicite : même origine que la page (le WAF route /app → Reverb).
    const scheme =
      (import.meta.env.VITE_REVERB_SCHEME as string) ||
      window.location.protocol.replace(':', '');
    const secure = scheme === 'https';
    const port =
      Number(import.meta.env.VITE_REVERB_PORT) ||
      Number(window.location.port) ||
      (secure ? 443 : 80);
    return new Echo({
      broadcaster: 'reverb',
      key: appKey,
      wsHost: (import.meta.env.VITE_REVERB_HOST as string) || window.location.hostname,
      wsPort: port,
      wssPort: port,
      forceTLS: secure,
      enabledTransports: ['ws', 'wss'],
      authEndpoint: '/api/v1/broadcasting/auth',
      auth: {
        headers: (() => {
          const headers: Record<string, string> = {};
          const token = getToken();
          if (token) headers.Authorization = `Bearer ${token}`;
          return headers;
        })(),
      },
    });
  })();
  return echoPromise;
}

export async function leaveAllChannels(): Promise<void> {
  const echo = await echoPromise;
  echo?.disconnect();
  echoPromise = null;
}
