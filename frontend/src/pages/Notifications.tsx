import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Tag } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/States';
import { SkeletonList } from '../components/ui/Skeleton';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from '../lib/hooks';
import { formatDateTime } from '../lib/format';
import type { AppNotification } from '../lib/types';

// Notifications in-app : alimentées par GET /notifications (événements métier
// côté serveur) + temps réel Echo sur user.{id}. La cloche push envoie
// l'abonnement à POST /push/subscriptions (VAPID en prod, endpoint factice en démo).
export default function Notifications() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: items, isLoading, isError } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  );
  const [pushState, setPushState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');

  const unread = items?.filter((n) => !n.read_at) ?? [];

  function open(n: AppNotification) {
    if (!n.read_at) markRead.mutate(n.id);
    if (n.link) navigate(n.link);
  }

  async function enablePush() {
    setPushState('busy');
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== 'granted') {
        setPushState('idle');
        return;
      }
      const vapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;
      let subscription: { endpoint: string; keys?: Record<string, string> };
      if (vapidKey && 'serviceWorker' in navigator && 'PushManager' in window) {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: vapidKey,
        });
        subscription = sub.toJSON() as typeof subscription;
      } else {
        // Démo sans VAPID : endpoint factice accepté par le mock.
        subscription = {
          endpoint: 'https://push.example.test/demo-subscription',
          keys: { p256dh: 'demo', auth: 'demo' },
        };
      }
      await api('/push/subscriptions', { method: 'POST', body: subscription });
      setPushState('done');
    } catch {
      setPushState('error');
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-encre">Notifications</h1>
        {unread.length > 0 && (
          <Button
            variant="ghost"
            loading={markAllRead.isPending}
            onClick={() => markAllRead.mutate()}
          >
            Tout marquer comme lu
          </Button>
        )}
      </div>

      <Card>
        <h2 className="mb-1 font-display font-bold text-encre">Notifications push</h2>
        <p className="mb-3 text-sm text-gris">
          Soyez averti des offres, étapes et paiements, même application fermée.
        </p>
        {permission === 'granted' && <Tag tone="vert">Notifications activées</Tag>}
        {pushState === 'done' && <Tag tone="vert">Abonnement enregistré</Tag>}
        {permission === 'denied' && (
          <Tag tone="rouge">Notifications bloquées par le navigateur</Tag>
        )}
        {permission !== 'granted' && permission !== 'denied' && (
          <Button size="md" loading={pushState === 'busy'} onClick={() => void enablePush()}>
            Activer les notifications
          </Button>
        )}
        {pushState === 'error' && (
          <p role="alert" className="mt-2 text-sm font-medium text-red-700">
            Impossible d’activer les notifications.
          </p>
        )}
        {user && <p className="mt-2 text-xs text-gris">Compte : {user.pseudonym}</p>}
      </Card>

      {isLoading ? (
        <SkeletonList rows={3} />
      ) : isError ? (
        <EmptyState title="Notifications indisponibles" />
      ) : !items?.length ? (
        <EmptyState title="Aucune notification" />
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((n) => (
            <li key={n.id}>
              <Card
                className={`cursor-pointer transition ${n.read_at ? 'opacity-70' : ''}`}
                onClick={() => open(n)}
              >
                <div className="flex items-start gap-3">
                  {!n.read_at && (
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-vert"
                    />
                  )}
                  <div className={n.read_at ? 'pl-5' : ''}>
                    <p className="font-semibold text-encre">{n.title}</p>
                    <p className="text-sm text-gris">{n.body}</p>
                    <p className="mt-1 text-xs text-gris">{formatDateTime(n.created_at)}</p>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
