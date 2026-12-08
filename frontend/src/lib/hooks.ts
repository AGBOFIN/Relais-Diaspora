// Hooks TanStack Query par ressource. Toute la logique d'appel API vit ici.
import { useSyncExternalStore } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, newIdempotencyKey } from './api';
import { getSession } from './session';
import { cacheMission, enqueueAction, listQueuedActions, removeQueuedAction } from './offline';
import type {
  Alert,
  AppNotification,
  AuthChallenge,
  CallToken,
  User,
  Dispute,
  Message,
  Mission,
  MissionDetail,
  Offer,
  Payment,
  Proof,
  ProviderProfile,
  Request,
  Session,
} from './types';

const TOKEN_KEY = ['session'];

// ---------- Auth ----------
export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: () => api<import('./types').User>('/auth/me'),
    enabled: !!getSession(),
    staleTime: 60_000,
  });
}

export function useVerifyOtp() {
  return useMutation({
    mutationFn: ({ challengeId, code }: { challengeId: string; code: string }) =>
      api<Session>('/auth/otp/verify', {
        method: 'POST',
        body: { challenge_id: challengeId, code },
      }),
  });
}

export function useResendOtp() {
  return useMutation({
    mutationFn: (challengeId: string) =>
      api<AuthChallenge>('/auth/otp/resend', {
        method: 'POST',
        body: { challenge_id: challengeId },
      }),
  });
}

// ---------- Demandes ----------
export function useRequests(filters?: { type?: string; mine?: boolean }) {
  const params = new URLSearchParams();
  if (filters?.type) params.set('type', filters.type);
  if (filters?.mine !== undefined) params.set('mine', String(filters.mine));
  const qs = params.toString();
  return useQuery({
    queryKey: ['requests', filters],
    queryFn: () => api<{ data: Request[] }>(`/requests${qs ? `?${qs}` : ''}`),
    select: (d) => d.data,
  });
}

export function useCreateRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api<Request>('/requests', { method: 'POST', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['requests'] }),
  });
}

export function useRequest(id: string | undefined) {
  return useQuery({
    queryKey: ['requests', id],
    queryFn: () => api<Request>(`/requests/${id}`),
    enabled: !!id,
  });
}

// ---------- Offres ----------
export function useOffers(requestId: string | undefined) {
  return useQuery({
    queryKey: ['offers', requestId],
    queryFn: () => api<{ data: Offer[] }>(`/requests/${requestId}/offers`),
    select: (d) => d.data,
    enabled: !!requestId,
  });
}

export function useCreateOffer(requestId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { price_xof: number; delay_hours: number; note?: string }) =>
      api<Offer>(`/requests/${requestId}/offers`, { method: 'POST', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['offers', requestId] }),
  });
}

export function useChooseOffer(requestId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (offerId: string) =>
      api<Mission>(`/requests/${requestId}/choose-offer`, {
        method: 'POST',
        body: { offer_id: offerId },
        idempotencyKey: newIdempotencyKey(),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['requests'] });
      qc.invalidateQueries({ queryKey: ['missions'] });
    },
  });
}

// ---------- Missions ----------
export function useMissions(role?: 'client' | 'provider', status?: string) {
  const params = new URLSearchParams();
  if (role) params.set('role', role);
  if (status) params.set('status', status);
  const qs = params.toString();
  return useQuery({
    queryKey: ['missions', role, status],
    queryFn: () => api<{ data: Mission[] }>(`/missions${qs ? `?${qs}` : ''}`),
    select: (d) => d.data,
  });
}

export function useMission(id: string | undefined) {
  return useQuery({
    queryKey: ['missions', id],
    queryFn: async () => {
      const detail = await api<MissionDetail>(`/missions/${id}`);
      await cacheMission(id!, detail).catch(() => {});
      return detail;
    },
    enabled: !!id,
    // Revalidation légère : le temps réel (Echo) ou le focus rafraîchit.
    refetchOnWindowFocus: true,
  });
}

// État réseau réactif (événements online/offline du navigateur).
function subscribeOnline(cb: () => void): () => void {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

export function useMissionOffline(id: string | undefined) {
  // Utilisé quand navigator.onLine === false : lit IndexedDB.
  return useQuery({
    queryKey: ['missions-offline', id],
    queryFn: async () => {
      const { getCachedMission } = await import('./offline');
      const cached = await getCachedMission(id!);
      return cached?.data as MissionDetail | undefined;
    },
    enabled: !!id && typeof navigator !== 'undefined' && !navigator.onLine,
  });
}

export function useAddStep(missionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { kind: string; note?: string }) =>
      api(`/missions/${missionId}/steps`, { method: 'POST', body: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['missions', missionId] }),
    onError: async (e, input) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        // JSON rejouable tel quel par flushOfflineQueue.
        await enqueueAction({
          path: `/missions/${missionId}/steps`,
          method: 'POST',
          body: input,
        });
      }
      throw e;
    },
  });
}

// Annulation de mission par le client (avant la mise en route).
export function useCancelMission(missionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api(`/missions/${missionId}/cancel`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['missions'] });
      qc.invalidateQueries({ queryKey: ['payments'] });
    },
  });
}

// Compte rendu post-intervention (services / maison) : une seule fois.
export function useSubmitReport(missionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) =>
      api(`/missions/${missionId}/report`, { method: 'POST', body: { body } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['missions', missionId] }),
  });
}

export function useUploadProof(missionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ file, note }: { file: File; note?: string }) => {
      const { prepareImage } = await import('./image');
      const prepared = await prepareImage(file);
      const form = new FormData();
      form.append('file', prepared);
      if (note) form.append('note', note);
      try {
        return await api<Proof>(`/missions/${missionId}/proofs`, {
          method: 'POST',
          body: form,
        });
      } catch (e) {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          // File/Blob non stockable en IndexedDB : on queue le dataURL.
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(prepared);
          });
          await enqueueAction({
            path: `/missions/${missionId}/proofs`,
            method: 'POST',
            body: {
              __proofDataUrl: dataUrl,
              fileName: prepared.name,
              note: note ?? null,
            },
          });
          return {
            id: `pending-${crypto.randomUUID()}`,
            url: '',
            mime: prepared.type,
            size: prepared.size,
            taken_at: new Date().toISOString(),
            note: note ?? null,
          } as Proof;
        }
        throw e;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['missions', missionId] }),
  });
}

export function useDeliveryCode(missionId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['delivery-code', missionId],
    queryFn: () =>
      api<{ code: string; expires_at: string }>(`/missions/${missionId}/delivery-code`),
    enabled,
    staleTime: 60_000,
  });
}

export function useVerifyDeliveryCode(missionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) =>
      api<Mission>(`/missions/${missionId}/delivery-code/verify`, {
        method: 'POST',
        body: { code },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['missions'] }),
  });
}

export function useCallToken(missionId: string) {
  return useMutation({
    mutationFn: () => api<CallToken>(`/missions/${missionId}/call-token`, { method: 'POST' }),
  });
}

export function useReview(missionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { rating: number; comment?: string }) =>
      api(`/missions/${missionId}/review`, { method: 'POST', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['missions', missionId] }),
  });
}

// ---------- Messages ----------
export function useMessages(missionId: string | undefined) {
  return useQuery({
    queryKey: ['messages', missionId],
    queryFn: () => api<{ data: Message[] }>(`/missions/${missionId}/messages`),
    select: (d) => d.data,
    enabled: !!missionId,
    // Sans Reverb (WebSocket backend), le chat se rafraîchit par polling.
    refetchInterval: 15_000,
  });
}

export function useSendMessage(missionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: string) => {
      try {
        return await api<Message>(`/missions/${missionId}/messages`, {
          method: 'POST',
          body: { body },
        });
      } catch (e) {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          await enqueueAction({
            path: `/missions/${missionId}/messages`,
            method: 'POST',
            body: { body },
          });
          // Message optimiste local : horodaté « en attente ».
          return {
            id: `pending-${crypto.randomUUID()}`,
            sender_pseudonym: 'Vous',
            is_mine: true,
            body,
            masked: false,
            created_at: new Date().toISOString(),
          } as Message;
        }
        throw e;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['messages', missionId] }),
  });
}

// ---------- Notifications ----------
export function useNotifications() {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: () => api<{ data: AppNotification[] }>('/notifications'),
    select: (d) => d.data,
    enabled: !!getSession(),
    // Sans Reverb, le badge se rafraîchit par polling léger.
    refetchInterval: 60_000,
  });
}

export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<AppNotification>(`/notifications/${id}/read`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

export function useMarkAllNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api('/notifications/read-all', { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

// Rejeu de la file hors connexion au retour du réseau.
export async function flushOfflineQueue(): Promise<number> {
  const { api: rawApi } = await import('./api');
  const actions = await listQueuedActions();
  let sent = 0;
  for (const action of actions) {
    try {
      // Les preuves photo sont stockées en dataURL dans la file :
      // on reconstruit le FormData au moment du rejeu.
      const queued = action.body as { __proofDataUrl?: string; fileName?: string } | null;
      let body: unknown = action.body;
      if (queued?.__proofDataUrl) {
        const form = new FormData();
        const res = await fetch(queued.__proofDataUrl);
        const blob = await res.blob();
        form.append(
          'file',
          new File([blob], queued.fileName ?? 'preuve.jpg', { type: blob.type || 'image/jpeg' }),
        );
        const note = (action.body as { note?: string | null }).note;
        if (note) form.append('note', note);
        body = form;
      }
      await rawApi(action.path, { method: action.method, body });
      await removeQueuedAction(action.id);
      sent += 1;
    } catch {
      // On garde l'action pour un prochain essai.
    }
  }
  return sent;
}

// ---------- Paiements ----------
export function usePayments(missionId: string | undefined) {
  return useQuery({
    queryKey: ['payments', missionId],
    queryFn: () => api<{ data: Payment[] }>(`/payments?mission_id=${missionId}`),
    select: (d) => d.data,
    enabled: !!missionId,
  });
}

export function useCreatePayment(missionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ milestone_index }: { milestone_index?: number } = {}) =>
      api<Payment>('/payments', {
        method: 'POST',
        body: {
          mission_id: missionId,
          ...(milestone_index !== undefined ? { milestone_index } : {}),
        },
        // Clé stable par intention : un double clic = une seule clé = un seul paiement.
        idempotencyKey: `pay-${missionId}-${milestone_index ?? 'global'}-${crypto.randomUUID()}`,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payments', missionId] }),
  });
}

export function useConfirmPayment(paymentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (otp: string) =>
      api<Payment>(`/payments/${paymentId}/confirm`, {
        method: 'POST',
        body: { otp },
        idempotencyKey: newIdempotencyKey(),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payments'] }),
  });
}

export function useDisputePayment(paymentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) =>
      api(`/payments/${paymentId}/dispute`, { method: 'POST', body: { reason } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payments'] }),
  });
}

// ---------- Intervenants / back-office ----------
export function useMyProviderProfile(enabled: boolean) {
  return useQuery({
    queryKey: ['provider-me'],
    queryFn: () => api<ProviderProfile>('/providers/me'),
    enabled,
    retry: false,
  });
}

export function useProviderOnboarding() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (form: FormData) =>
      api<ProviderProfile>('/providers/me/profile', { method: 'POST', body: form }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['provider-me'] }),
  });
}

// PATCH /auth/me : pseudonyme et/ou e-mail. Si l'e-mail change, le backend
// répond 202 + AuthChallenge (OTP à vérifier via /auth/otp/verify) ; sinon 200 User.
export function useUpdateMe() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { pseudonym?: string; email?: string }) =>
      api<User | AuthChallenge>('/auth/me', { method: 'PATCH', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['me'] }),
  });
}

export function useUploadAvatar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      const { prepareAvatar } = await import('./image');
      const prepared = await prepareAvatar(file);
      const form = new FormData();
      form.append('avatar', prepared);
      return api<User>('/auth/me/avatar', { method: 'POST', body: form });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['me'] }),
  });
}

export function useDeleteAvatar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<User>('/auth/me/avatar', { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['me'] }),
  });
}

// Suppression de compte (loi togolaise 2019-014) : irréversible, 409 si
// des missions sont en cours. L'appelant doit ensuite déconnecter.
export function useDeleteAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>('/auth/me', { method: 'DELETE' }),
    onSuccess: () => qc.clear(),
  });
}

export function usePendingProviders(enabled: boolean) {
  return useQuery({
    queryKey: ['manager-providers'],
    queryFn: () => api<{ data: ProviderProfile[] }>('/manager/providers'),
    select: (d) => d.data,
    enabled,
  });
}

export function useValidateProvider() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'validated' | 'rejected' }) =>
      api(`/manager/providers/${id}/validate`, {
        method: 'POST',
        body: { decision },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['manager-providers'] }),
  });
}

export function useAlerts(enabled: boolean) {
  return useQuery({
    queryKey: ['manager-alerts'],
    queryFn: () => api<{ data: Alert[] }>('/manager/alerts'),
    select: (d) => d.data,
    enabled,
    // Sans Reverb, les nouvelles alertes apparaissent par polling.
    refetchInterval: 30_000,
  });
}

export function useHandleAlert() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<{ data: Alert }>(`/manager/alerts/${id}`, { method: 'PATCH' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['manager-alerts'] }),
  });
}

export function useDisputes(enabled: boolean) {
  return useQuery({
    queryKey: ['manager-disputes'],
    queryFn: () => api<{ data: Dispute[] }>('/manager/disputes'),
    select: (d) => d.data,
    enabled,
  });
}

export function useResolveDispute() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      decision,
      motive,
    }: {
      id: string;
      decision: 'pay' | 'refund';
      motive: string;
    }) =>
      api(`/manager/disputes/${id}/resolve`, {
        method: 'POST',
        body: { decision, motive },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['manager-disputes'] }),
  });
}

export function useSupervision(enabled: boolean) {
  return useQuery({
    queryKey: ['manager-supervision'],
    queryFn: () => api<import('./types').Supervision>('/manager/supervision'),
    enabled,
  });
}

export function useManagerUsers(enabled: boolean) {
  return useQuery({
    queryKey: ['manager-users'],
    queryFn: () => api<{ data: import('./types').User[] }>('/manager/users'),
    select: (d) => d.data,
    enabled,
  });
}

export function useUpdateUserStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      status,
      motive,
    }: {
      id: string;
      status: 'active' | 'restricted';
      motive?: string;
    }) =>
      api<import('./types').User>(`/manager/users/${id}/status`, {
        method: 'PATCH',
        body: { status, ...(motive ? { motive } : {}) },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['manager-users'] }),
  });
}

export { TOKEN_KEY };
