import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { router } from './app/router'
import { OfflineBanner } from './components/OfflineBanner'
import { UpdatePrompt } from './components/UpdatePrompt'
import './styles/index.css'

const queryClient = new QueryClient()

function renderApp() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <OfflineBanner />
        <UpdatePrompt />
      </QueryClientProvider>
    </StrictMode>,
  )
}

// MSW ne démarre que si VITE_USE_MOCKS=true (jamais en prod réelle).
// Import dynamique : le bundle worker n'est pas embarqué sinon.
async function bootstrap() {
  if (import.meta.env.VITE_USE_MOCKS === 'true') {
    const { worker } = await import('./mocks/browser')
    await worker.start({ onUnhandledFrame: 'bypass' })
  }
  renderApp()
}

void bootstrap()
