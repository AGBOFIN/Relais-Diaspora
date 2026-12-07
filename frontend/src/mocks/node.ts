// Serveur MSW pour Vitest : les tests unitaires tournent toujours
// contre les mocks, indépendamment de VITE_USE_MOCKS.
import { setupServer } from 'msw/node'
import { handlers } from './handlers'

export const server = setupServer(...handlers)
