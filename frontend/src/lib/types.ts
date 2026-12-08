// Types domaine alignés sur openapi.yaml (src/api/schema.d.ts généré par openapi-typescript).

export type Role = 'client' | 'provider' | 'manager' | 'admin';
export type UserStatus = 'pending' | 'active' | 'restricted';

export interface User {
  id: string;
  pseudonym: string;
  role: Role;
  status: UserStatus;
  avatar_url?: string | null;
  rating_avg?: number | null;
  // E-mail : exposé UNIQUEMENT sur GET/PATCH /auth/me (compte courant).
  // Les ressources publiques (listes, missions) ne le renvoient jamais.
  email?: string | null;
}

export type RequestType = 'course' | 'service' | 'maison' | 'construction';
export type RequestStatus =
  | 'published'
  | 'attributed'
  | 'in_progress'
  | 'proof_deposited'
  | 'on_the_way'
  | 'delivered'
  | 'confirmed'
  | 'cancelled'
  | 'disputed';

export interface RequestItem {
  label: string;
  quantity: number;
}

export interface RequestDetails {
  items?: RequestItem[];
  receipt_required?: boolean;
  category?: string;
  appointment_at?: string;
  report_expected?: boolean;
  period_start?: string;
  period_end?: string;
  tasks?: string[];
  report_with_photos?: boolean;
  milestones?: { label: string; amount_xof: number }[];
  photos_dated?: boolean;
  [key: string]: unknown;
}

export interface Request {
  id: string;
  type: RequestType;
  title: string;
  description?: string | null;
  budget_cap_xof?: number | null;
  location?: string | null;
  deadline_at?: string | null;
  status: RequestStatus;
  details?: RequestDetails;
  client_pseudonym: string;
  created_at: string;
}

export interface Offer {
  id: string;
  request_id: string;
  provider_pseudonym: string;
  provider_rating?: number | null;
  price_xof: number;
  delay_hours: number;
  note?: string | null;
  status: 'proposed' | 'chosen' | 'rejected' | 'withdrawn';
  created_at: string;
}

export type MissionStatus =
  | 'attribuee'
  | 'en_cours'
  | 'preuve_deposee'
  | 'en_route'
  | 'livree'
  | 'confirmee'
  | 'annulee'
  | 'litige';

export interface Proof {
  id: string;
  url: string;
  mime: string;
  size: number;
  taken_at: string;
  note?: string | null;
}

export interface MissionStep {
  id: string;
  kind: string;
  note?: string | null;
  proof?: Proof | null;
  created_at: string;
}

export interface Mission {
  id: string;
  request_id: string;
  status: MissionStatus;
  title: string;
  type: RequestType;
  price_xof?: number | null;
  counterparty_pseudonym: string;
  my_role: 'client' | 'provider';
  address?: string | null;
  created_at: string;
}

export interface Review {
  id: string;
  rating: number;
  comment?: string | null;
  author_pseudonym: string;
  created_at: string;
}

export interface MissionDetail extends Mission {
  steps: MissionStep[];
  proofs: Proof[];
  payment_state?: PaymentState | null;
  review?: Review | null;
  milestones?: { label: string; amount_xof: number }[] | null;
  request?: Request | null;
  report?: { body: string; created_at: string } | null;
}

export type PaymentState =
  | 'initie'
  | 'attente_fonds'
  | 'sequestre'
  | 'verse'
  | 'attente_confirmation'
  | 'cloture'
  | 'litige'
  | 'echec'
  | 'rembourse';

export interface Payment {
  id: string;
  mission_id: string;
  amount_xof: number;
  milestone_index?: number | null;
  milestone_label?: string | null;
  state: PaymentState;
  reference?: string | null;
  created_at: string;
  timeline?: { state: string; at: string }[];
}

export interface Message {
  id: string;
  sender_pseudonym: string;
  is_mine: boolean;
  body: string;
  masked: boolean;
  created_at: string;
}

export interface CallToken {
  token: string;
  url: string;
  room: string;
  identity: string;
  expires_at: string;
}

export type ProviderKind = 'livreur' | 'prestataire' | 'gardien';
export type ProviderStatus = 'pending' | 'validated' | 'rejected';

export interface ProviderProfile {
  id: string;
  user_pseudonym: string;
  kind: ProviderKind;
  status: ProviderStatus;
  validated_at?: string | null;
  rating_avg?: number | null;
  created_at: string;
}

export interface Alert {
  id: string;
  user_pseudonym: string;
  mission_id?: string | null;
  kind: 'masked_message' | 'blocked_message' | 'repeated_detection';
  score: number;
  decision: string;
  status: 'open' | 'handled';
  created_at: string;
}

export interface DetectionEvent {
  id: string;
  user_pseudonym: string;
  mission_id?: string | null;
  normalized: string;
  rule_hits: string[];
  score: number;
  decision: 'masked' | 'blocked';
  created_at: string;
}

export interface SupervisionStats {
  users_total: number;
  users_active: number;
  users_restricted: number;
  requests_open: number;
  missions_active: number;
  payments_sequestre_xof: number;
  payments_cloture_xof: number;
  alerts_open: number;
  disputes_open: number;
  detections_7d: number;
}

export interface Supervision {
  stats: SupervisionStats;
  detections: DetectionEvent[];
  risky_users: { user_pseudonym: string; detections: number; last_score: number }[];
}

export interface Dispute {
  id: string;
  payment_id: string;
  mission_id: string;
  amount_xof: number;
  reason: string;
  opened_by_pseudonym: string;
  state: 'open' | 'resolved';
  decision?: 'pay' | 'refund' | null;
  motive?: string | null;
  previous_status?: string | null;
  created_at: string;
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  link?: string | null;
  read_at?: string | null;
  created_at: string;
}

export interface AuthChallenge {
  challenge_id: string;
  otp_sent_to_hint: string;
  expires_in: number;
  attempts_left: number;
  simulated_code?: string;
}

export interface Session {
  token: string;
  token_type: 'Bearer';
  user: User;
}
