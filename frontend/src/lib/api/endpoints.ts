// Endpoints typés du contrat API v1. Chaque fonction correspond à une
// route réelle (vérifiée contre backend routes.php) — les formes de
// réponse sont celles de docs/openapi-contrat-reference.yaml.
import { api, apiFetch, listData } from './client'
import type {
  Alert,
  AuthChallenge,
  DeliveryCode,
  Dispute,
  Message,
  Mission,
  MissionDetail,
  MissionStep,
  Offer,
  Payment,
  Proof,
  ProviderProfile,
  Request,
  Session,
  User,
} from '../types'

// ---------- Auth ----------

export const auth = {
  login: (email: string, password: string) =>
    api.post<AuthChallenge>('/auth/login', { email, password }, { anonymous: true }),
  register: (body: {
    pseudonym: string
    email: string
    password: string
    password_confirmation: string
    consent: boolean
    role_hint?: string
  }) => api.post<AuthChallenge>('/auth/register', body, { anonymous: true }),
  verifyOtp: (challenge_id: string, code: string) =>
    api.post<Session>('/auth/otp/verify', { challenge_id, code }, { anonymous: true }),
  resendOtp: (challenge_id: string) =>
    api.post<AuthChallenge>('/auth/otp/resend', { challenge_id }, { anonymous: true }),
  logout: () => api.post('/auth/logout'),
  me: () => api.get<User>('/auth/me'),
}

// ---------- Requests & offers ----------

export const requests = {
  list: (params?: { type?: string; status?: string; mine?: boolean }) => {
    const q = new URLSearchParams()
    if (params?.type) q.set('type', params.type)
    if (params?.status) q.set('status', params.status)
    if (params?.mine) q.set('mine', 'true')
    const qs = q.toString()
    return api.get<{ data: Request[] }>(`/requests${qs ? `?${qs}` : ''}`).then(listData)
  },
  get: (id: string) => api.get<Request>(`/requests/${id}`),
  create: (body: Record<string, unknown>) => api.post<Request>('/requests', body),
  offers: (requestId: string) =>
    api.get<{ data: Offer[] }>(`/requests/${requestId}/offers`).then(listData),
  createOffer: (requestId: string, body: { price_xof: number; delay_hours: number; note?: string }) =>
    api.post<Offer>(`/requests/${requestId}/offers`, body),
  chooseOffer: (requestId: string, offerId: string) =>
    api.post<Mission>(`/requests/${requestId}/choose-offer`, { offer_id: offerId }),
}

// ---------- Missions ----------

export const missions = {
  list: (params?: { role?: 'client' | 'provider'; status?: string }) => {
    const q = new URLSearchParams()
    if (params?.role) q.set('role', params.role)
    if (params?.status) q.set('status', params.status)
    const qs = q.toString()
    return api.get<{ data: Mission[] }>(`/missions${qs ? `?${qs}` : ''}`).then(listData)
  },
  get: (id: string) => api.get<MissionDetail>(`/missions/${id}`),
  addStep: (id: string, kind: string, note?: string) =>
    api.post<MissionStep>(`/missions/${id}/steps`, { kind, note }),
  uploadProof: (id: string, file: File, note?: string) => {
    const form = new FormData()
    form.set('file', file)
    if (note) form.set('note', note)
    return api.postForm<Proof>(`/missions/${id}/proofs`, form)
  },
  getProof: (missionId: string, proofId: string) =>
    apiFetch(`/missions/${missionId}/proofs/${proofId}`, { raw: true }),
  deliveryCode: (id: string) => api.get<DeliveryCode>(`/missions/${id}/delivery-code`),
  verifyDeliveryCode: (id: string, code: string) =>
    api.post<Mission>(`/missions/${id}/delivery-code/verify`, { code }),
  callToken: (id: string) =>
    api.post<{ token: string; url: string; room: string; identity: string; expires_at: string }>(
      `/missions/${id}/call-token`,
    ),
  review: (id: string, rating: number, comment?: string) =>
    api.post(`/missions/${id}/review`, { rating, comment }),
}

// ---------- Messages (REST envoi + polling ; Echo réception plus tard) ----------

export const messages = {
  list: (missionId: string, before?: string) => {
    const qs = before ? `?before=${encodeURIComponent(before)}` : ''
    return api.get<{ data: Message[] }>(`/missions/${missionId}/messages${qs}`).then(listData)
  },
  send: (missionId: string, body: string) =>
    api.post<Message>(`/missions/${missionId}/messages`, { body }),
}

// ---------- Payments ----------

export const payments = {
  get: (missionId: string) => api.get<Payment>(`/payments?mission_id=${encodeURIComponent(missionId)}`),
  create: (missionId: string, idempotencyKey: string) =>
    api.post<Payment>('/payments', { mission_id: missionId }, { headers: { 'Idempotency-Key': idempotencyKey } }),
  confirm: (paymentId: string, otp: string) =>
    api.post<Payment>(`/payments/${paymentId}/confirm`, { otp }),
  dispute: (paymentId: string, reason: string) =>
    api.post<Dispute>(`/payments/${paymentId}/dispute`, { reason }),
  receipt: (paymentId: string) => apiFetch(`/payments/${paymentId}/receipt`, { raw: true }),
}

// ---------- Provider & back-office ----------

export const provider = {
  me: () => api.get<ProviderProfile>('/providers/me'),
  saveProfile: (body: Record<string, unknown>) => api.post<ProviderProfile>('/providers/me/profile', body),
}

export const manager = {
  users: (q?: string) => api.get<{ data: User[] }>(`/manager/users${q ? `?q=${encodeURIComponent(q)}` : ''}`).then(listData),
  alerts: () => api.get<{ data: Alert[] }>('/manager/alerts').then(listData),
  disputes: () => api.get<{ data: Dispute[] }>('/manager/disputes').then(listData),
  resolveDispute: (id: string, decision: 'pay' | 'refund', motive: string) =>
    api.post(`/manager/disputes/${id}/resolve`, { decision, motive }),
}
