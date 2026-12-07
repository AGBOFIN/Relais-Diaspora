// Worker MSW pour le navigateur : démarré uniquement quand
// VITE_USE_MOCKS=true (voir main.tsx). Jamais en production réelle.
import { setupWorker } from 'msw/browser'
import { handlers } from './handlers'

export const worker = setupWorker(...handlers)
