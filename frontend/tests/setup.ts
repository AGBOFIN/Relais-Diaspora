// Setup Vitest : les tests tournent contre les mocks MSW
// (src/mocks), indépendamment de VITE_USE_MOCKS.
import { afterAll, afterEach, beforeAll } from 'vitest'
import { server } from '../src/mocks/node'

beforeAll(() => server.listen({ onUnhandledFrame: 'bypass' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
