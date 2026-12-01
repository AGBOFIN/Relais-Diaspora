// Abonnement temps réel à une mission : réception SEULE.
// Toute action (message, étape, paiement) part par POST /api — jamais par WS.
// Sans Reverb configuré, retourne une fonction vide (TanStack Query prend le relais).
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getEcho, realtimeEnabled } from './realtime';
import { getToken } from './session';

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
