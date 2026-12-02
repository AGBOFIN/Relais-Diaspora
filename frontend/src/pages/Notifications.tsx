import { useState } from 'react';
import { Card, Tag } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/States';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';

// Notifications in-app : file locale + demande de permission Web Push.
// L'abonnement Push envoie le endpoint à POST /push/subscriptions.
export default function Notifications() {
  const { user } = useAuth();
  const [items] = useState([
    {
      id: 'n1',
      title: 'Nouvelle offre reçue',
      body: 'Kofi a proposé 12 000 FCFA pour vos courses.',
      at: 'il y a 2 h',
      read: false,
    },
    {
      id: 'n2',
      title: 'Mission en cours',
      body: 'Votre mission « Courses pharmacie » est en cours.',
      at: 'hier',
      read: true,
    },
    {
      id: 'n3',
      title: 'Paiement séquestré',
      body: '7 500 FCFA sont séquestrés pour votre mission.',
      at: 'hier',
      read: true,
    },
  ]);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  );
  const [error, setError] = useState('');

  async function enablePush() {
    setError('');
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm === 'granted') {
        // En démo : on enregistre un endpoint factice. En prod :
        // const reg = await navigator.serviceWorker.ready;
        // const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: VAPID_KEY });
        await api('/push/subscriptions', {
          method: 'POST',
          body: {
            endpoint: 'https://push.example.test/demo-subscription',
            keys: { p256dh: 'demo', auth: 'demo' },
          },
        });
      }
    } catch {
      setError('Impossible d’activer les notifications.');
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl font-bold text-encre">Notifications</h1>

      <Card>
        <h2 className="mb-1 font-display font-bold text-encre">Notifications push</h2>
        <p className="mb-3 text-sm text-gris">
          Soyez averti des offres, étapes et paiements, même application fermée.
        </p>
        {permission === 'granted' && <Tag tone="vert">Notifications activées</Tag>}
        {permission === 'denied' && (
          <Tag tone="rouge">Notifications bloquées par le navigateur</Tag>
        )}
        {permission !== 'granted' && permission !== 'denied' && (
          <Button size="md" onClick={() => void enablePush()}>
            Activer les notifications
          </Button>
        )}
        {error && (
          <p role="alert" className="mt-2 text-sm font-medium text-red-700">
            {error}
          </p>
        )}
        {user && <p className="mt-2 text-xs text-gris">Compte : {user.pseudonym}</p>}
      </Card>

      {items.length === 0 ? (
        <EmptyState title="Aucune notification" />
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((n) => (
            <li key={n.id}>
              <Card className={n.read ? 'opacity-70' : ''}>
                <p className="font-semibold text-encre">{n.title}</p>
                <p className="text-sm text-gris">{n.body}</p>
                <p className="mt-1 text-xs text-gris">{n.at}</p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
