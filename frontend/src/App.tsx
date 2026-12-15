import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Layout, type NavItem } from './components/ui/Layout';
import { InstallBanner } from './components/ui/InstallBanner';
import { IosInstallHint } from './components/ui/IosInstallHint';
import { SkeletonList } from './components/ui/Skeleton';
import { useAuth } from './lib/auth';
import { flushOfflineQueue, useNotifications } from './lib/hooks';
import { getEcho, leaveAllChannels, realtimeEnabled } from './lib/realtime';
import { useUserRealtime } from './lib/useRealtime';
import { getSession, getToken } from './lib/session';
import { useToast } from './components/ui/Toast';
import {
  IconBell,
  IconClipboardList,
  IconPlus,
  IconSearch,
  IconSliders,
  IconUser,
} from './components/ui/icons';
import type { Role } from './lib/types';

// Découpage par route (lazy loading) pour la performance.
const Landing = lazy(() => import('./pages/Landing'));
const Confidentialite = lazy(() => import('./pages/Confidentialite'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const OtpVerify = lazy(() => import('./pages/OtpVerify'));
const MissionsHome = lazy(() => import('./pages/MissionsHome'));
const MissionDetail = lazy(() => import('./pages/MissionDetail'));
const Call = lazy(() => import('./pages/Call'));
const NewRequest = lazy(() => import('./pages/NewRequest'));
const RequestOffers = lazy(() => import('./pages/RequestOffers'));
const RequestsMarket = lazy(() => import('./pages/RequestsMarket'));
const ProviderHome = lazy(() => import('./pages/ProviderHome'));
const WelcomeClient = lazy(() => import('./pages/WelcomeClient'));
const Backoffice = lazy(() => import('./pages/Backoffice'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Profile = lazy(() => import('./pages/Profile'));
const Offline = lazy(() => import('./pages/Offline'));
const UiKit = lazy(() => import('./pages/UiKit'));

function PageLoader() {
  return (
    <div className="pt-6">
      <SkeletonList rows={5} />
    </div>
  );
}

function RequireAuth({ children, roles }: { children: React.ReactNode; roles?: Role[] }) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) {
    return <Navigate to="/connexion" state={{ from: location }} replace />;
  }
  if (roles && user && !roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

function RedirectByRole() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/connexion" replace />;
  if (user.role === 'client') return <Navigate to="/missions" replace />;
  if (user.role === 'provider') return <Navigate to="/demandes" replace />;
  return <Navigate to="/gestion" replace />;
}

// Pas d'onglet « Messages » : la messagerie vit dans le détail de chaque
// mission (chat intégré), il n'existe pas de page /messages dédiée.
const clientNav: NavItem[] = [
  {
    to: '/missions',
    label: 'Missions',
    icon: <IconClipboardList className="h-5 w-5" />,
    end: true,
  },
  {
    to: '/missions/nouvelle',
    label: 'Demande',
    icon: <IconPlus className="h-6 w-6" />,
    end: true,
    primary: true,
  },
  {
    to: '/notifications',
    label: 'Alertes',
    icon: <IconBell className="h-5 w-5" />,
  },
  { to: '/profil', label: 'Profil', icon: <IconUser className="h-5 w-5" /> },
];

const providerNav: NavItem[] = [
  {
    to: '/demandes',
    label: 'Demandes',
    icon: <IconSearch className="h-5 w-5" />,
    end: true,
  },
  {
    to: '/missions',
    label: 'Mes missions',
    icon: <IconClipboardList className="h-5 w-5" />,
  },
  {
    to: '/notifications',
    label: 'Alertes',
    icon: <IconBell className="h-5 w-5" />,
  },
  { to: '/profil', label: 'Profil', icon: <IconUser className="h-5 w-5" /> },
];

const managerNav: NavItem[] = [
  {
    to: '/gestion',
    label: 'Gestion',
    icon: <IconSliders className="h-5 w-5" />,
    end: true,
  },
  {
    to: '/notifications',
    label: 'Alertes',
    icon: <IconBell className="h-5 w-5" />,
  },
  { to: '/profil', label: 'Profil', icon: <IconUser className="h-5 w-5" /> },
];

function navFor(user: ReturnType<typeof useAuth>['user'], unreadNotifications = 0): NavItem[] {
  const withBadge = (items: NavItem[]): NavItem[] =>
    items.map((item) =>
      item.to === '/notifications' ? { ...item, badge: unreadNotifications } : item,
    );
  if (!user) return withBadge(clientNav);
  if (user.role === 'provider') return withBadge(providerNav);
  if (user.role === 'manager' || user.role === 'admin') return withBadge(managerNav);
  return withBadge(clientNav);
}

function AppRoutes() {
  const { user } = useAuth();
  const toast = useToast();
  const { data: notifications } = useNotifications();
  const unreadCount = notifications?.filter((n) => !n.read_at).length ?? 0;
  // Canal privé user.{id} : toast + notification navigateur temps réel.
  useUserRealtime(user?.id, (n) => toast(`${n.title} — ${n.body}`));
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Publiques */}
        <Route path="/" element={<Landing />} />
        <Route path="/confidentialite" element={<Confidentialite />} />
        <Route path="/connexion" element={<Login />} />
        <Route path="/inscription" element={<Register />} />
        <Route path="/login" element={<Navigate to="/connexion" replace />} />
        <Route path="/register" element={<Navigate to="/inscription" replace />} />
        <Route path="/verification" element={<OtpVerify />} />
        <Route path="/hors-ligne" element={<Offline />} />
        <Route path="/dev/ui-kit" element={<UiKit />} />

        {/* Client */}
        <Route
          element={
            <RequireAuth roles={['client', 'provider', 'manager', 'admin']}>
              <Layout items={navFor(user, unreadCount)} />
            </RequireAuth>
          }
        >
          <Route path="/app" element={<RedirectByRole />} />
          <Route path="/missions" element={<MissionsHome />} />
          <Route
            path="/missions/nouvelle"
            element={
              <RequireAuth roles={['client']}>
                <NewRequest />
              </RequireAuth>
            }
          />
          <Route path="/missions/:id" element={<MissionDetail />} />
          <Route path="/missions/:id/appel" element={<Call />} />
          <Route
            path="/demandes"
            element={
              <RequireAuth roles={['provider']}>
                <RequestsMarket />
              </RequireAuth>
            }
          />
          <Route
            path="/demandes/:id/offres"
            element={
              <RequireAuth roles={['client', 'provider']}>
                <RequestOffers />
              </RequireAuth>
            }
          />
          <Route
            path="/bienvenue"
            element={
              <RequireAuth roles={['client']}>
                <WelcomeClient />
              </RequireAuth>
            }
          />
          <Route
            path="/intervenant"
            element={
              <RequireAuth roles={['provider']}>
                <ProviderHome />
              </RequireAuth>
            }
          />
          <Route
            path="/gestion"
            element={
              <RequireAuth roles={['manager', 'admin']}>
                <Backoffice />
              </RequireAuth>
            }
          />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/profil" element={<Profile />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export default function App() {
  const navigate = useNavigate();
  // Perte de réseau : la page dédiée /hors-ligne (missions en cache +
  // file d'attente) remplace les écrans d'erreur. Au retour réseau, on
  // rejoue la file puis on ramène l'utilisateur dans l'app.
  useEffect(() => {
    function onOffline() {
      if (window.location.pathname !== '/hors-ligne') navigate('/hors-ligne');
    }
    function onOnline() {
      void flushOfflineQueue().catch(() => {});
      if (window.location.pathname === '/hors-ligne') {
        navigate(getSession() ? '/app' : '/', { replace: true });
      }
    }
    if (!navigator.onLine) onOffline();
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [navigate]);

  // Temps réel : connexion Echo si configuré (réception uniquement).
  useEffect(() => {
    if (!realtimeEnabled() || !getToken()) return;
    let disposed = false;
    void getEcho().then((echo) => {
      if (disposed) void echo?.disconnect();
    });
    return () => {
      disposed = true;
      void leaveAllChannels();
    };
  }, []);

  return (
    <>
      <AppRoutes />
      <InstallBanner />
      <IosInstallHint />
    </>
  );
}
