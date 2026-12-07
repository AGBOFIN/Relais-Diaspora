// Types du contrat API v1 (openapi.yaml) — alias frontend.
// Le backend fait foi ; les écarts connus sont dans docs/ecarts-contrat.md.

export type Role = 'client' | 'provider' | 'manager' | 'admin'

// Statuts compte : pending (OTP ou validation profil), active,
// restricted (récidive détection contacts — LOT 4B), rejected.
export type UserStatus = 'pending' | 'active' | 'restricted' | 'rejected'

/** Schéma `User` du contrat : 6 clés, additionalProperties false. */
export interface User {
  id: string
  pseudonym: string
  role: Role
  status: UserStatus
  avatar_url: string | null
  rating_avg: number | null
}

export type RequestType = 'course' | 'service' | 'maison' | 'construction'
export type RequestStatus = 'published' | 'attributed' | 'in_progress' | 'closed' | 'cancelled'

export interface RequestItem {
  label: string
  quantity: number
}

/** Corps de `details` variable selon `type` (course/service/maison/construction). */
export interface RequestDetails {
  items?: RequestItem[]
  receipt_required?: boolean
  category?: string
  appointment_at?: string | null
  report_expected?: boolean
  period_start?: string | null
  period_end?: string | null
  tasks?: string[]
  report_with_photos?: boolean
  milestones?: { label: string; amount_xof: number }[]
  photos_dated?: boolean
}

export interface Request {
  id: string
  type: RequestType
  title: string
  description: string | null
  budget_cap_xof: number | null
  location: string | null
  deadline_at: string | null
  status: RequestStatus
  details: RequestDetails
  client_pseudonym: string
  created_at: string
}

export type OfferStatus = 'proposed' | 'chosen' | 'rejected'

export interface Offer {
  id: string
  request_id: string
  provider_pseudonym: string
  provider_rating: number | null
  price_xof: number
  delay_hours: number
  status: OfferStatus
  created_at: string
}

export type MissionStatus =
  | 'attribuee'
  | 'en_cours'
  | 'preuve_deposee'
  | 'en_route'
  | 'livree'
  | 'confirmee'
  | 'annulee'
  | 'litige'

export type PaymentState =
  | 'initie'
  | 'attente_fonds'
  | 'sequestre'
  | 'verse'
  | 'attente_confirmation'
  | 'cloture'
  | 'litige'
  | 'rembourse'
  | 'echec'

export interface MissionStep {
  id: string
  kind: string
  note: string | null
  proof: Proof | null
  created_at: string
}

export interface Proof {
  id: string
  url: string
  mime: string
  size: number
  taken_at: string
  note: string | null
}

export interface Mission {
  id: string
  request_id: string
  status: MissionStatus
  title: string
  type: RequestType
  price_xof: number | null
  counterparty_pseudonym: string
  my_role: 'client' | 'provider'
  address: string | null
  created_at: string
}

/** `MissionDetail` : mission + frise, preuves, paiement.
 *  Le code de remise n'y figure PAS (écarts §25) : le client le
 *  récupère via GET /missions/{id}/delivery-code → DeliveryCode,
 *  l'intervenant le vérifie via POST …/delivery-code/verify. */
export interface MissionDetail extends Mission {
  steps: MissionStep[]
  proofs: Proof[]
  /** État du paiement courant, null si aucun (écarts §25). */
  payment_state: PaymentState | null
}

/** Réponse de GET /missions/{id}/delivery-code (client uniquement). */
export interface DeliveryCode {
  code: string
  expires_at: string
}

export interface Message {
  id: string
  sender_pseudonym: string
  is_mine: boolean
  /** Texte nettoyé, ou l'avertissement si `masked` (LOT 4B). */
  body: string
  masked: boolean
  created_at: string
}

export interface PaymentTimelineEntry {
  state: PaymentState
  at: string
}

export interface Payment {
  id: string
  mission_id?: string
  amount_xof: number
  state: PaymentState
  reference: string
  created_at: string
  timeline: PaymentTimelineEntry[]
}

export type ProviderKind = 'livreur' | 'prestataire' | 'gardien'
export type ProviderProfileStatus = 'pending' | 'validated' | 'rejected'

export interface ProviderProfile {
  id: string
  user_pseudonym?: string
  kind: ProviderKind
  status: ProviderProfileStatus
  created_at: string
}

export interface Alert {
  id: string
  user_pseudonym: string
  mission_id?: string | null
  kind: string
  score: number
  decision: 'masked' | 'flagged' | 'blocked'
  status: 'open' | 'resolved'
  created_at: string
}

export interface Dispute {
  id: string
  payment_id: string
  mission_id: string
  amount_xof: number
  reason: string
  opened_by_pseudonym: string
  state: 'open' | 'resolved'
  decision?: 'pay' | 'refund'
  motive?: string
  created_at: string
}

// ---------- Auth ----------

/** Réponse de POST /auth/login et /auth/register (201) et /otp/resend. */
export interface AuthChallenge {
  challenge_id: string
  otp_sent_to_hint: string
  expires_in: number
  attempts_left: number
  /** Présent uniquement en local/demo/testing — jamais en prod. */
  simulated_code?: string
}

/** Réponse de POST /auth/otp/verify et GET /auth/me (objet User nu). */
export interface Session {
  token: string
  token_type: 'Bearer'
  user: User
}
