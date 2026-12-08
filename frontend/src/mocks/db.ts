// Base de données en mémoire pour MSW : seedée avec des comptes de démo.
// Aucune donnée réelle. Les UUID sont des faux UUID v4.
import type {
  Alert,
  DetectionEvent,
  Dispute,
  Message,
  MissionDetail,
  Offer,
  Payment,
  ProviderProfile,
  Request,
  User,
} from '../lib/types';

export interface StoredUser extends User {
  email: string;
  phone?: string;
  password: string;
  consent_at?: string;
}

export interface OtpChallenge {
  id: string;
  email: string;
  code: string;
  attempts_left: number;
  expires_at: number;
  // Changement d'e-mail en attente de vérification OTP.
  pending_email_change?: { user_id: string; new_email: string };
  // Données d'inscription en attente de vérification OTP.
  registration?: {
    pseudonym: string;
    password: string;
    role_hint?: 'client' | 'provider';
    consent_at: string;
  };
}

export interface StoredMission extends MissionDetail {
  client_id: string;
  provider_id: string;
  request: Request;
}

export const db = {
  users: new Map<string, StoredUser>(),
  tokens: new Map<string, string>(), // token -> userId
  challenges: new Map<string, OtpChallenge>(),
  requests: new Map<string, Request & { client_id: string }>(),
  offers: [] as Offer[],
  missions: new Map<string, StoredMission>(),
  messages: new Map<string, Message[]>(), // missionId -> messages
  payments: new Map<string, Payment & { mission_id: string }>(),
  deliveryCodes: new Map<string, { code: string; used: boolean; expires_at?: string }>(), // missionId
  providerProfiles: new Map<string, ProviderProfile & { user_id: string; decision?: string }>(),
  alerts: [] as Alert[],
  detectionEvents: [] as DetectionEvent[],
  disputes: [] as Dispute[],
  reviews: [] as {
    id: string;
    mission_id: string;
    author_id: string;
    rating: number;
    comment: string | null;
    created_at: string;
  }[],
  notifications: [] as {
    id: string;
    user_id: string;
    type: string;
    title: string;
    body: string;
    link: string | null;
    read_at: string | null;
    created_at: string;
  }[],
  pushSubscriptions: [] as unknown[],
  idempotency: new Map<string, unknown>(), // key -> réponse
  deliveryAttempts: new Map<string, number>(),
  // Horodatages des détections de contact (récidive = ≥3 sous 7 jours).
  detectionCount: new Map<string, number[]>(),
  restrictions: [] as {
    id: string;
    user_id: string;
    user_pseudonym: string;
    action: 'restricted' | 'reactivated';
    motive: string | null;
    actor_pseudonym: string;
    created_at: string;
  }[],
};

function uuid(seed: number): string {
  // UUID déterministe et valide pour la démo.
  const hex = seed.toString(16).padStart(12, '0');
  return `00000000-0000-4000-8000-${hex}`;
}

const now = Date.now();
const iso = (offsetMin: number) => new Date(now + offsetMin * 60_000).toISOString();

function seed(): void {
  // --- Utilisateurs de démonstration ---
  const mk = (
    seedNum: number,
    pseudonym: string,
    email: string,
    role: User['role'],
    status: User['status'] = 'active',
  ): StoredUser => ({
    id: uuid(seedNum),
    pseudonym,
    email,
    password: 'Demo#2026',
    role,
    status,
  });

  const client = mk(1, 'Afi', 'client@demo.test', 'client');
  const livreur = mk(2, 'Kofi', 'livreur@demo.test', 'provider');
  const prestataire = mk(3, 'Mariam', 'prestataire@demo.test', 'provider', 'restricted');
  const responsable = mk(4, 'Responsable', 'responsable@demo.test', 'manager');
  const admin = mk(5, 'Admin', 'admin@demo.test', 'admin');
  const nouveau = mk(6, 'NewIntervenant', 'intervenant@demo.test', 'provider', 'pending');

  for (const u of [client, livreur, prestataire, responsable, admin, nouveau]) {
    db.users.set(u.id, u);
    db.tokens.set(`demo-token-${u.id}`, u.id);
  }

  // --- Demandes ---
  const reqCourse: Request & { client_id: string } = {
    id: uuid(101),
    client_id: client.id,
    type: 'course',
    title: 'Courses au marché',
    description: 'Liste de courses à faire au marché de Bè, Lomé.',
    budget_cap_xof: 15000,
    location: 'Marché de Bè, Lomé',
    deadline_at: iso(60 * 24),
    status: 'published',
    details: {
      items: [
        { label: 'Riz 5 kg', quantity: 1 },
        { label: 'Huile', quantity: 2 },
        { label: 'Tomate', quantity: 1 },
      ],
      receipt_required: true,
    },
    client_pseudonym: client.pseudonym,
    created_at: iso(-120),
  };

  const reqService: Request & { client_id: string } = {
    id: uuid(102),
    client_id: client.id,
    type: 'service',
    title: 'Plomberie — fuite évier',
    description: "Fuite sous l'évier de la cuisine, besoin d'un plombier.",
    budget_cap_xof: 20000,
    location: 'Cococodji, Lomé',
    deadline_at: iso(60 * 48),
    status: 'published',
    details: { category: 'plomberie', appointment_at: iso(60 * 24), report_expected: true },
    client_pseudonym: client.pseudonym,
    created_at: iso(-60),
  };

  const reqMaison: Request & { client_id: string } = {
    id: uuid(103),
    client_id: client.id,
    type: 'maison',
    title: 'Garde de maison pendant absence',
    description: 'Maison à surveiller pendant 2 semaines, jardin + courriers.',
    budget_cap_xof: 30000,
    location: 'Hôpital, Lomé',
    deadline_at: iso(60 * 24 * 14),
    status: 'published',
    details: {
      period_start: iso(60 * 24 * 2),
      period_end: iso(60 * 24 * 16),
      tasks: ['Arroser le jardin', 'Relever le courrier'],
      report_with_photos: true,
      address: 'Rue des Jardins 12, derrière la pharmacie, Hôpital, Lomé',
    },
    client_pseudonym: client.pseudonym,
    created_at: iso(-30),
  };

  const reqConso: Request & { client_id: string } = {
    id: uuid(104),
    client_id: client.id,
    type: 'construction',
    title: 'Rénovation chambre',
    description: 'Peinture et carrelage, devis par jalons.',
    budget_cap_xof: 150000,
    location: 'Agoè, Lomé',
    deadline_at: iso(60 * 24 * 30),
    status: 'published',
    details: {
      milestones: [
        { label: 'Préparation', amount_xof: 40000 },
        { label: 'Peinture', amount_xof: 60000 },
        { label: 'Carrelage', amount_xof: 50000 },
      ],
      photos_dated: true,
    },
    client_pseudonym: client.pseudonym,
    created_at: iso(-10),
  };

  // Une mission déjà en cours pour illustrer la frise.
  const reqDone: Request & { client_id: string } = {
    id: uuid(105),
    client_id: client.id,
    type: 'course',
    title: 'Courses pharmacie',
    description: 'Acheter des médicaments sur ordonnance (photo fournie).',
    budget_cap_xof: 8000,
    location: 'Pharmacie du centre, Lomé',
    deadline_at: iso(-60 * 24 * 2),
    status: 'in_progress',
    details: { items: [{ label: 'Ordonnance', quantity: 1 }], receipt_required: true },
    client_pseudonym: client.pseudonym,
    created_at: iso(-60 * 24 * 3),
  };

  for (const r of [reqCourse, reqService, reqMaison, reqConso, reqDone]) {
    db.requests.set(r.id, r);
  }

  // --- Offres ---
  const offer1: Offer = {
    id: uuid(201),
    request_id: reqCourse.id,
    provider_pseudonym: 'Kofi',
    provider_rating: 4.6,
    price_xof: 12000,
    delay_hours: 6,
    status: 'proposed',
    created_at: iso(-30),
  };
  const offer2: Offer = {
    id: uuid(202),
    request_id: reqCourse.id,
    provider_pseudonym: 'Mariam',
    provider_rating: 4.2,
    price_xof: 13500,
    delay_hours: 4,
    status: 'proposed',
    created_at: iso(-20),
  };
  // Offre sur la demande construction : illustrera le paiement par jalons.
  const offer3: Offer = {
    id: uuid(203),
    request_id: reqConso.id,
    provider_pseudonym: 'Kofi',
    provider_rating: 4.6,
    price_xof: 150000,
    delay_hours: 720,
    status: 'proposed',
    created_at: iso(-15),
  };
  db.offers.push(offer1, offer2, offer3);

  // --- Mission en cours ---
  const mission: StoredMission = {
    id: uuid(301),
    request_id: reqDone.id,
    client_id: client.id,
    provider_id: livreur.id,
    status: 'en_cours',
    title: reqDone.title,
    type: 'course',
    price_xof: 7500,
    counterparty_pseudonym: 'Kofi',
    my_role: 'client',
    request: reqDone,
    steps: [
      { id: uuid(401), kind: 'published', note: 'Demande publiée', created_at: iso(-60 * 24 * 3) },
      {
        id: uuid(402),
        kind: 'attributed',
        note: 'Offre de Kofi acceptée',
        created_at: iso(-60 * 24 * 3 + 60),
      },
      {
        id: uuid(403),
        kind: 'in_progress',
        note: 'Kofi est en route vers le marché',
        created_at: iso(-120),
      },
    ],
    proofs: [],
    created_at: iso(-60 * 24 * 3),
  };
  db.missions.set(mission.id, mission);

  db.messages.set(mission.id, [
    {
      id: uuid(501),
      sender_pseudonym: 'Kofi',
      is_mine: false,
      body: 'Bonjour, je pars au marché dans 10 minutes.',
      masked: false,
      created_at: iso(-90),
    },
    {
      id: uuid(502),
      sender_pseudonym: 'Afi',
      is_mine: true,
      body: "Parfait, merci. N'oublie pas le reçu.",
      masked: false,
      created_at: iso(-80),
    },
  ]);

  const payment: Payment & { mission_id: string } = {
    id: uuid(601),
    mission_id: mission.id,
    amount_xof: 7500,
    state: 'sequestre',
    reference: 'PAY-DEMO-001',
    created_at: iso(-60 * 24 * 3 + 120),
    timeline: [
      { state: 'initie', at: iso(-60 * 24 * 3 + 120) },
      { state: 'sequestre', at: iso(-60 * 24 * 3 + 125) },
    ],
  };
  db.payments.set(payment.id, payment);
  db.deliveryCodes.set(mission.id, {
    code: 'RD-4821',
    used: false,
    expires_at: iso(24),
  });

  // --- Mission terminée avec avis (illustre l'affichage des notes) ---
  const reqTermine: Request & { client_id: string } = {
    id: uuid(106),
    client_id: client.id,
    type: 'course',
    title: 'Courses pharmacie (terminée)',
    description: 'Achat de médicaments sur ordonnance.',
    budget_cap_xof: 10000,
    location: 'Pharmacie du centre, Lomé',
    deadline_at: iso(-60 * 24 * 4),
    status: 'confirmed',
    details: { items: [{ label: 'Ordonnance', quantity: 1 }], receipt_required: true },
    client_pseudonym: client.pseudonym,
    created_at: iso(-60 * 24 * 6),
  };
  db.requests.set(reqTermine.id, reqTermine);

  const missionDone: StoredMission = {
    id: uuid(302),
    request_id: reqTermine.id,
    client_id: client.id,
    provider_id: livreur.id,
    status: 'confirmee',
    title: reqTermine.title,
    type: 'course',
    price_xof: 9000,
    counterparty_pseudonym: 'Kofi',
    my_role: 'client',
    request: reqTermine,
    steps: [
      {
        id: uuid(411),
        kind: 'published',
        note: 'Demande publiée',
        created_at: iso(-60 * 24 * 6),
      },
      {
        id: uuid(412),
        kind: 'attributed',
        note: 'Offre de Kofi acceptée',
        created_at: iso(-60 * 24 * 6 + 60),
      },
      {
        id: uuid(413),
        kind: 'delivered',
        note: 'Code de remise validé',
        created_at: iso(-60 * 24 * 5),
      },
      {
        id: uuid(414),
        kind: 'confirmed',
        note: 'Mission confirmée par le client',
        created_at: iso(-60 * 24 * 4),
      },
    ],
    proofs: [],
    created_at: iso(-60 * 24 * 6),
  };
  db.missions.set(missionDone.id, missionDone);
  db.messages.set(missionDone.id, []);
  db.payments.set(uuid(602), {
    id: uuid(602),
    mission_id: missionDone.id,
    amount_xof: 9000,
    state: 'cloture',
    reference: 'PAY-DEMO-002',
    created_at: iso(-60 * 24 * 6 + 120),
    timeline: [
      { state: 'initie', at: iso(-60 * 24 * 6 + 120) },
      { state: 'cloture', at: iso(-60 * 24 * 4) },
    ],
  });
  db.reviews.push({
    id: uuid(1001),
    mission_id: missionDone.id,
    author_id: client.id,
    rating: 5,
    comment: 'Très ponctuel, achats conformes au reçu.',
    created_at: iso(-30),
  });

  // --- Profil intervenant en attente (pour le back-office) ---
  db.providerProfiles.set(uuid(701), {
    id: uuid(701),
    user_id: nouveau.id,
    user_pseudonym: 'NewIntervenant',
    kind: 'livreur',
    status: 'pending',
    created_at: iso(-60 * 24),
  });

  // Profil déjà validé : Kofi peut déposer des offres.
  db.providerProfiles.set(uuid(702), {
    id: uuid(702),
    user_id: livreur.id,
    user_pseudonym: livreur.pseudonym,
    kind: 'prestataire',
    status: 'validated',
    validated_at: iso(-60 * 24 * 10),
    created_at: iso(-60 * 24 * 12),
  });

  // --- Alertes de détection ---
  db.alerts.push(
    {
      id: uuid(801),
      user_pseudonym: 'Kofi',
      mission_id: mission.id,
      kind: 'masked_message',
      score: 3,
      decision: 'masked',
      status: 'open',
      created_at: iso(-50),
    },
    {
      id: uuid(802),
      user_pseudonym: 'Mariam',
      kind: 'blocked_message',
      score: 5,
      decision: 'blocked',
      status: 'open',
      created_at: iso(-30),
    },
  );

  // --- Journal de détection (supervision) ---
  db.detectionEvents.push(
    {
      id: uuid(803),
      user_pseudonym: 'Kofi',
      mission_id: mission.id,
      normalized: 'mon numero +228 90 12 34 56',
      rule_hits: ['numéro de téléphone'],
      score: 2,
      decision: 'masked',
      created_at: iso(-50),
    },
    {
      id: uuid(804),
      user_pseudonym: 'Mariam',
      normalized: 'ecris moi sur whatsapp',
      rule_hits: ['application de contact'],
      score: 4,
      decision: 'blocked',
      created_at: iso(-30),
    },
  );

  // --- Litige de démo ---
  db.disputes.push({
    id: uuid(901),
    payment_id: payment.id,
    mission_id: mission.id,
    amount_xof: 7500,
    reason: 'Le reçu ne correspond pas à la commande.',
    opened_by_pseudonym: 'Afi',
    state: 'open',
    previous_status: 'en_cours',
    created_at: iso(-20),
  });

  // --- Notifications de démo ---
  const notif = (
    seedNum: number,
    userId: string,
    type: string,
    title: string,
    body: string,
    link: string | null,
    read: boolean,
    offsetMin: number,
  ) =>
    db.notifications.push({
      id: uuid(seedNum),
      user_id: userId,
      type,
      title,
      body,
      link,
      read_at: read ? iso(offsetMin) : null,
      created_at: iso(offsetMin),
    });

  notif(
    1101,
    client.id,
    'offer_received',
    'Nouvelle offre reçue',
    'Kofi a proposé 12 000 FCFA pour « Courses au marché ».',
    `/demandes/${reqCourse.id}/offres`,
    false,
    -30,
  );
  notif(
    1102,
    client.id,
    'payment',
    'Paiement séquestré',
    '7 500 FCFA sont séquestrés pour « Courses pharmacie ».',
    `/missions/${mission.id}`,
    true,
    -60 * 24 * 3 + 125,
  );
  notif(
    1103,
    livreur.id,
    'payment',
    'Paiement séquestré',
    '9 000 FCFA sont séquestrés pour « Courses pharmacie (terminée) ».',
    `/missions/${missionDone.id}`,
    false,
    -60 * 24 * 6 + 125,
  );
  notif(
    1104,
    livreur.id,
    'review',
    'Nouvel avis reçu',
    'Afi vous a laissé 5/5 sur « Courses pharmacie (terminée) ».',
    `/missions/${missionDone.id}`,
    false,
    -30,
  );
  // --- Restrictions de démo ---
  db.restrictions.push({
    id: uuid(1002),
    user_id: prestataire.id,
    user_pseudonym: prestataire.pseudonym,
    action: 'restricted',
    motive: 'Récidive : 3 détections de coordonnées sous 7 jours.',
    actor_pseudonym: 'system',
    created_at: iso(-60 * 24 * 2),
  });
}

export function resetDb(): void {
  db.users.clear();
  db.tokens.clear();
  db.challenges.clear();
  db.requests.clear();
  db.offers = [];
  db.missions.clear();
  db.messages.clear();
  db.payments.clear();
  db.deliveryCodes.clear();
  db.providerProfiles.clear();
  db.alerts = [];
  db.detectionEvents = [];
  db.disputes = [];
  db.reviews = [];
  db.notifications = [];
  db.pushSubscriptions = [];
  db.idempotency.clear();
  db.deliveryAttempts.clear();
  db.detectionCount.clear();
  db.restrictions = [];
  seed();
}

seed();
