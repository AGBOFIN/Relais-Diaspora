// Abonnement temps réel à une mission : réception SEULE.
// Toute action (message, étape, paiement) part par POST /api — jamais par WS.
// Sans Reverb configuré, retourne une fonction vide (TanStack Query prend le relais).
import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getEcho, realtimeEnabled } from './realtime';
import { getToken } from './session';
import type { AppNotification } from './types';

export function useMissionRealtime(missionId: string | undefined): void {
  const qc = useQueryClient();

  useEffect(() => {
    if (!missionId || !realtimeEnabled() || !getToken()) return;
    let cancelled = false;
    let channel: { leave: () => void } | null = null;

    void getEcho().then((echo) => {
      if (!echo || cancelled) return;
      channel = echo
        .private(`mission.${missionId}`)
        .listen('.MissionUpdated', () => {
          void qc.invalidateQueries({ queryKey: ['missions', missionId] });
          void qc.invalidateQueries({ queryKey: ['messages', missionId] });
          void qc.invalidateQueries({ queryKey: ['payments', missionId] });
        })
        .listen('.PaymentUpdated', () => {
          void qc.invalidateQueries({ queryKey: ['payments', missionId] });
          void qc.invalidateQueries({ queryKey: ['missions', missionId] });
        })
        .listen('.MessageReceived', () => {
          void qc.invalidateQueries({ queryKey: ['messages', missionId] });
        }) as unknown as { leave: () => void };
    });

    return () => {
      cancelled = true;
      channel?.leave();
    };
  }, [missionId, qc]);
}

// Abonnement au canal privé `user.{id}` : notifications applicatives.
// Rafraîchit la liste, affiche un toast et une notification navigateur
// (si la permission a été accordée sur la page Notifications).
export function useUserRealtime(
  userId: string | undefined,
  onNotification?: (n: AppNotification) => void,
): void {
  const qc = useQueryClient();
  const cb = useRef(onNotification);
  useEffect(() => {
    cb.current = onNotification;
  }, [onNotification]);

  useEffect(() => {
    if (!userId || !realtimeEnabled() || !getToken()) return;
    let cancelled = false;
    let channel: { leave: () => void } | null = null;

    void getEcho().then((echo) => {
      if (!echo || cancelled) return;
      channel = echo
        .private(`App.Models.User.${userId}`)
        .listen('.NotificationCreated', (event: { notification?: AppNotification }) => {
          void qc.invalidateQueries({ queryKey: ['notifications'] });
          const n = event?.notification;
          if (!n) return;
          cb.current?.(n);
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            new Notification(n.title, { body: n.body, tag: n.id });
          }
        }) as unknown as { leave: () => void };
    });

    return () => {
      cancelled = true;
      channel?.leave();
    };
  }, [userId, qc]);
}
