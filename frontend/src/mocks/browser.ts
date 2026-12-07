// Démarre MSW dans le navigateur (activé via VITE_USE_MSW=true).
import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

export const worker = setupWorker(...handlers);

export async function startMocks(): Promise<void> {
  // MSW actif par défaut en dev ; VITE_USE_MSW=false pour viser la vraie API.
  if (import.meta.env.DEV && import.meta.env.VITE_USE_MSW !== 'false') {
    await worker.start({
      onUnhandledRequest: 'bypass',
      serviceWorker: { url: '/mockServiceWorker.js' },
    });
  }
}
