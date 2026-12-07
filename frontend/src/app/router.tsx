import { createBrowserRouter } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { RequireAuth } from '../components/RequireAuth'
import { AuthPage } from '../pages/AuthPage'
import { HomePage } from '../pages/HomePage'
import { MissionDetailPage } from '../pages/MissionDetailPage'
import { MissionsPage } from '../pages/MissionsPage'
import { NewRequestPage } from '../pages/NewRequestPage'
import { OfflinePage } from '../pages/OfflinePage'
import { RequestDetailPage } from '../pages/RequestDetailPage'
import { RequestsPage } from '../pages/RequestsPage'

export const router = createBrowserRouter([
  { path: '/auth', element: <AuthPage /> },
  { path: '/offline', element: <OfflinePage /> },
  {
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/requests', element: <RequestsPage /> },
      { path: '/requests/new', element: <NewRequestPage /> },
      { path: '/requests/:id', element: <RequestDetailPage /> },
      { path: '/missions', element: <MissionsPage /> },
      { path: '/missions/:id', element: <MissionDetailPage /> },
    ],
  },
])
