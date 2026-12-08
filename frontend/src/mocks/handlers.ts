// Handlers MSW : simulent toute l'API v1 sans back-end.
// Règles métier reproduites : OTP 000000, masquage des contacts,
// machine à états paiement, code de remise à usage unique, idempotence.
import { http, HttpResponse, type JsonBodyType } from 'msw';
import { db, resetDb, type StoredMission, type StoredUser } from './db';
import type {
  Message,
  MissionStatus,
  Offer,
  PaymentState,
  Request as ApiRequest,
} from '../lib/types';

const API = '/api/v1';
const OTP_CODE = '000000';

// ---------- Helpers ----------
function uuid(): string {
  return crypto.randomUUID();
}

function userFromRequest(request: Request): StoredUser | null {
  const auth = request.headers.get('Authorization');
  const token = auth?.replace('Bearer ', '');
  const userId = token ? db.tokens.get(token) : undefined;
  return userId ? (db.users.get(userId) ?? null) : null;
}

function publicUser(u: StoredUser) {
  // Règle n°1 : jamais email ni téléphone exposés (avatar_url est public).
  return {
    id: u.id,
    pseudonym: u.pseudonym,
    role: u.role,
    status: u.status,
    avatar_url: u.avatar_url ?? null,
    rating_avg: u.role === 'provider' ? ratingForProvider(u.id) : null,
  };
}

// /auth/me : le compte courant voit en plus son propre e-mail.
function meUser(u: StoredUser) {
  return { ...publicUser(u), email: u.email };
}

// Adresse exacte d'une maison : masquée tant que l'annonce est publiée
// et que le demandeur consulte lui-même. Révélée après attribution.
function maskMaisonAddress<
  T extends { type: string; status: string; client_id?: string; details?: Record<string, unknown> },
>(r: T, viewer: StoredUser): T {
  if (r.type !== 'maison' || !r.details?.address) return r;
  if (r.client_id === viewer.id || r.status !== 'published') return r;
  const { address: _a, ...details } = r.details;
  return { ...r, details };
}

// Note moyenne d'un intervenant : moyenne des avis sur ses missions.
function ratingForProvider(providerId: string): number | null {
  const missionIds = new Set(
    [...db.missions.values()].filter((m) => m.provider_id === providerId).map((m) => m.id),
  );
  const ratings = db.reviews.filter((r) => missionIds.has(r.mission_id)).map((r) => r.rating);
  if (!ratings.length) return null;
  return Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10;
}

function ratingForPseudonym(pseudonym: string): number | null {
  const provider = [...db.users.values()].find((u) => u.pseudonym === pseudonym);
  return provider ? ratingForProvider(provider.id) : null;
}

function json(data: JsonBodyType, status = 200) {
  return HttpResponse.json(data, { status });
}

function forbidden(msg = 'Action non autorisée pour ce rôle.') {
  return json({ message: msg }, 403);
}

// Compte restreint (récidive) : les actions métier sont bloquées,
// la consultation reste possible.
function restrictedError() {
  return json({ message: 'Votre compte est restreint. Contactez le support.' }, 403);
}

// Journalise une restriction/réactivation (traçabilité des décisions).
function logRestriction(
  target: StoredUser,
  action: 'restricted' | 'reactivated',
  motive: string | null,
  actorPseudonym: string,
): void {
  db.restrictions.push({
    id: uuid(),
    user_id: target.id,
    user_pseudonym: target.pseudonym,
    action,
    motive,
    actor_pseudonym: actorPseudonym,
    created_at: new Date().toISOString(),
  });
}

// Récidive : ≥3 détections de contact sous 7 jours → restriction automatique.
function recordDetection(user: StoredUser): void {
  const weekAgo = Date.now() - 7 * 24 * 3600_000;
  const hits = (db.detectionCount.get(user.id) ?? []).filter((t) => t > weekAgo);
  hits.push(Date.now());
  db.detectionCount.set(user.id, hits);
  if (hits.length >= 3 && user.status !== 'restricted') {
    user.status = 'restricted';
    db.alerts.push({
      id: uuid(),
      user_pseudonym: user.pseudonym,
      kind: 'repeated_detection',
      score: hits.length,
      decision: 'restricted',
      status: 'open',
      created_at: new Date().toISOString(),
    });
    notifyManagers(
      'Utilisateur restreint automatiquement',
      `${user.pseudonym} a été restreint après 3 détections de coordonnées sous 7 jours.`,
    );
    logRestriction(
      user,
      'restricted',
      'Récidive : 3 détections de coordonnées sous 7 jours.',
      'system',
    );
  }
}

function validation(errors: Record<string, string[]>) {
  return json({ message: 'Les données envoyées sont invalides.', errors }, 422);
}

// Détection de contacts : e-mail, ≥8 chiffres, liens, mots-clés.
const CONTACT_PATTERNS: { re: RegExp; label: string }[] = [
  { re: /[\w.+-]+@[\w-]+\.[\w.]+/, label: 'e-mail' },
  { re: /https?:\/\/|www\./i, label: 'lien' },
  { re: /(\+|00)?\d[\d\s.-]{7,}\d/, label: 'numéro de téléphone' },
  {
    re: /whats\s?app|\btelegram\b|\bfacebook\b|\binstagram\b|\binsta\b|\btiktok\b|\bsnapchat\b|\bdiscord\b|\bsignal\b/i,
    label: 'application de contact',
  },
  {
    re: /(hors|en dehors)\s+(de\s+|du\s+|des\s+|de la\s+|d'|l'|la\s+|le\s+)?(l'appli|l'application|la plateforme|le site|plateforme|site)/i,
    label: 'contournement',
  },
];

export function detectContact(body: string): {
  blocked: boolean;
  score: number;
  rule_hits: string[];
  normalized: string;
} {
  const normalized = body.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  let score = 0;
  const rule_hits: string[] = [];
  for (const { re, label } of CONTACT_PATTERNS) {
    if (re.test(normalized)) {
      score += 2;
      if (!rule_hits.includes(label)) rule_hits.push(label);
    }
  }
  // Toute coordonnée détectée suffit à masquer le message (démo).
  return { blocked: score >= 2, score, rule_hits, normalized };
}

const MASK_WARNING = 'Les coordonnées ne sont pas autorisées sur la plateforme';

function missionStep(kind: string, note: string | null, createdAt: string) {
  return { id: uuid(), kind, note, proof: null, created_at: createdAt };
}

// Notifications in-app : chaque événement métier notifie le(s) concerné(s).
// En prod, le serveur émet aussi `.NotificationCreated` sur `user.{id}` (Echo/Reverb).
function notify(
  userId: string | null | undefined,
  type: string,
  title: string,
  body: string,
  link: string | null = null,
): void {
  if (!userId) return;
  db.notifications.push({
    id: uuid(),
    user_id: userId,
    type,
    title,
    body,
    link,
    read_at: null,
    created_at: new Date().toISOString(),
  });
}

// L'autre participant d'une mission (acteur exclu).
function missionCounterpartyId(m: StoredMission, actorId: string): string {
  return m.client_id === actorId ? m.provider_id : m.client_id;
}

// Alerte au responsable : notification in-app à tous les managers/admins.
function notifyManagers(title: string, body: string): void {
  for (const u of db.users.values()) {
    if (u.role === 'manager' || u.role === 'admin') {
      notify(u.id, 'alert', title, body, '/gestion');
    }
  }
}

// ---------- Handlers ----------
export const handlers = [
  // ===== AUTH =====
  http.post(`${API}/auth/register`, async ({ request }) => {
    const body = (await request.json()) as {
      pseudonym: string;
      email: string;
      password: string;
      password_confirmation?: string;
      consent?: boolean;
      role_hint?: 'client' | 'provider';
    };
    const errors: Record<string, string[]> = {};
    if (!body.pseudonym || body.pseudonym.length < 3) errors.pseudonym = ['3 caractères minimum.'];
    if (!body.email?.includes('@')) errors.email = ['E-mail invalide.'];
    if ((body.password ?? '').length < 8) errors.password = ['8 caractères minimum.'];
    if (body.password !== body.password_confirmation)
      errors.password_confirmation = ['Les mots de passe diffèrent.'];
    if (body.consent !== true) errors.consent = ["Vous devez accepter la politique d'utilisation."];
    if (Object.keys(errors).length) return validation(errors);

    const challengeId = uuid();
    db.challenges.set(challengeId, {
      id: challengeId,
      email: body.email,
      code: OTP_CODE,
      attempts_left: 5,
      expires_at: Date.now() + 10 * 60_000,
      registration: {
        pseudonym: body.pseudonym,
        password: body.password,
        role_hint: body.role_hint,
        consent_at: new Date().toISOString(),
      },
    });
    return json(
      {
        challenge_id: challengeId,
        otp_sent_to_hint: body.email.replace(/^(.{1}).*(@.*)$/, '$1***$2'),
        expires_in: 600,
        attempts_left: 5,
        simulated_code: OTP_CODE,
      },
      201,
    );
  }),

  http.post(`${API}/auth/login`, async ({ request }) => {
    const body = (await request.json()) as { email: string; password: string };
    const user = [...db.users.values()].find(
      (u) => u.email === body.email && u.password === body.password,
    );
    if (!user) return json({ message: 'Identifiants invalides.' }, 401);

    const challengeId = uuid();
    db.challenges.set(challengeId, {
      id: challengeId,
      email: body.email,
      code: OTP_CODE,
      attempts_left: 5,
      expires_at: Date.now() + 10 * 60_000,
    });
    return json({
      challenge_id: challengeId,
      otp_sent_to_hint: body.email.replace(/^(.{1}).*(@.*)$/, '$1***$2'),
      expires_in: 600,
      attempts_left: 5,
      simulated_code: OTP_CODE,
    });
  }),

  http.post(`${API}/auth/otp/verify`, async ({ request }) => {
    const body = (await request.json()) as { challenge_id: string; code: string };
    const challenge = db.challenges.get(body.challenge_id);
    if (!challenge || challenge.expires_at < Date.now()) {
      return json({ message: 'Code expiré, demandez un nouveau code.' }, 401);
    }
    if (challenge.attempts_left <= 0) {
      return json({ message: 'Trop de tentatives. Connectez-vous à nouveau.' }, 422);
    }
    if (body.code !== challenge.code) {
      challenge.attempts_left -= 1;
      return json({ message: 'Code incorrect.', attempts_left: challenge.attempts_left }, 401);
    }

    db.challenges.delete(body.challenge_id);
    // Changement d'e-mail : le défi porte le nouveau mail à appliquer.
    if (challenge.pending_email_change) {
      const pending = challenge.pending_email_change;
      const target = db.users.get(pending.user_id);
      if (!target) return json({ message: 'Compte introuvable.' }, 401);
      target.email = pending.new_email;
      const token = `demo-token-${target.id}`;
      db.tokens.set(token, target.id);
      return json({ token, token_type: 'Bearer', user: meUser(target) });
    }
    // Retrouver l'utilisateur par e-mail (login) ou créer au register.
    let user = [...db.users.values()].find((u) => u.email === challenge.email);
    if (!user) {
      const reg = challenge.registration;
      const id = uuid();
      user = {
        id,
        pseudonym: reg?.pseudonym ?? `User-${id.slice(0, 4)}`,
        email: challenge.email,
        password: reg?.password ?? '',
        role: reg?.role_hint === 'provider' ? 'provider' : 'client',
        status: 'active',
        consent_at: reg?.consent_at,
      };
      db.users.set(id, user);
    }
    const token = `demo-token-${user.id}`;
    db.tokens.set(token, user.id);
    return json({ token, token_type: 'Bearer', user: publicUser(user) });
  }),

  http.post(`${API}/auth/otp/resend`, async ({ request }) => {
    const body = (await request.json()) as { challenge_id: string };
    const challenge = db.challenges.get(body.challenge_id);
    if (!challenge) return json({ message: 'Défi introuvable.' }, 404);
    return json({
      challenge_id: challenge.id,
      otp_sent_to_hint: challenge.email.replace(/^(.{1}).*(@.*)$/, '$1***$2'),
      expires_in: 600,
      attempts_left: challenge.attempts_left,
      simulated_code: OTP_CODE,
    });
  }),

  http.post(`${API}/auth/logout`, ({ request }) => {
    const auth = request.headers.get('Authorization');
    if (auth) db.tokens.delete(auth.replace('Bearer ', ''));
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(`${API}/auth/me`, ({ request }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    return json(meUser(user));
  }),

  // PATCH /auth/me : pseudonyme et/ou e-mail. Changer l'e-mail renvoie
  // 202 + AuthChallenge (OTP à vérifier via /auth/otp/verify).
  http.patch(`${API}/auth/me`, async ({ request }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    const body = (await request.json()) as { pseudonym?: string; email?: string };
    const errors: Record<string, string[]> = {};
    if (body.pseudonym !== undefined) {
      if (body.pseudonym.trim().length < 3) errors.pseudonym = ['3 caractères minimum.'];
      else if (detectContact(body.pseudonym).blocked)
        errors.pseudonym = ['Coordonnées interdites dans le pseudonyme.'];
    }
    if (body.email !== undefined && !body.email.includes('@'))
      errors.email = ['E-mail invalide.'];
    if (Object.keys(errors).length) return validation(errors);

    if (body.pseudonym !== undefined) user.pseudonym = body.pseudonym.trim();
    if (body.email !== undefined && body.email !== user.email) {
      const challengeId = uuid();
      db.challenges.set(challengeId, {
        id: challengeId,
        email: body.email,
        code: OTP_CODE,
        attempts_left: 5,
        expires_at: Date.now() + 10 * 60_000,
        pending_email_change: { user_id: user.id, new_email: body.email },
      });
      return json(
        {
          challenge_id: challengeId,
          otp_sent_to_hint: body.email.replace(/^(.{1}).*(@.*)$/, '$1***$2'),
          expires_in: 600,
          attempts_left: 5,
          simulated_code: OTP_CODE,
        },
        202,
      );
    }
    return json(meUser(user));
  }),

  // Avatar : upload (multipart, champ « avatar ») et suppression.
  http.post(`${API}/auth/me/avatar`, async ({ request }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    const form = await request.formData();
    const file = form.get('avatar');
    if (!(file instanceof File)) return validation({ avatar: ['Image requise.'] });
    // Mock : pas de stockage réel, on renvoie un data-URI 1×1 valide.
    user.avatar_url =
      'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    return json(meUser(user));
  }),

  http.delete(`${API}/auth/me/avatar`, ({ request }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    user.avatar_url = null;
    return json(meUser(user));
  }),

  // Suppression de compte (loi togolaise 2019-014) : irréversible.
  // Refusée tant qu'une mission est en cours ou une demande est publiée.
  http.delete(`${API}/auth/me`, ({ request }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);

    const activeMission = [...db.missions.values()].find(
      (m) =>
        (m.client_id === user.id || m.provider_id === user.id) &&
        !['confirmee', 'annulee'].includes(m.status),
    );
    if (activeMission)
      return json(
        { message: 'Terminez ou annulez vos missions en cours avant de supprimer le compte.' },
        409,
      );
    const openRequest = [...db.requests.values()].find(
      (r) => r.client_id === user.id && r.status === 'published',
    );
    if (openRequest)
      return json({ message: 'Retirez vos demandes publiées avant de supprimer le compte.' }, 409);

    db.users.delete(user.id);
    for (const [token, uid] of db.tokens) if (uid === user.id) db.tokens.delete(token);
    for (const [cid, c] of db.challenges) if (c.email === user.email) db.challenges.delete(cid);
    for (const [pid, p] of db.providerProfiles)
      if (p.user_id === user.id) db.providerProfiles.delete(pid);
    db.notifications = db.notifications.filter((n) => n.user_id !== user.id);
    return new HttpResponse(null, { status: 204 });
  }),

  // ===== REQUESTS =====
  http.get(`${API}/requests`, ({ request }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    const url = new URL(request.url);
    const type = url.searchParams.get('type');
    const mine = url.searchParams.get('mine') === 'true';
    let list = [...db.requests.values()];
    if (type) list = list.filter((r) => r.type === type);
    if (mine || user.role === 'client') list = list.filter((r) => r.client_id === user.id);
    else if (user.role === 'provider') list = list.filter((r) => r.status === 'published');
    return json({ data: list.map((r) => maskMaisonAddress(r, user)) });
  }),

  http.post(`${API}/requests`, async ({ request }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    if (user.status === 'restricted') return restrictedError();
    if (user.role !== 'client') return forbidden('Seul un client peut publier une demande.');
    const body = (await request.json()) as Record<string, unknown>;
    const errors: Record<string, string[]> = {};
    if (!body.type) errors.type = ['Type requis.'];
    if (!body.title || String(body.title).length < 3)
      errors.title = ['Titre de 3 caractères minimum.'];
    if (Object.keys(errors).length) return validation(errors);

    const requestObj = {
      id: uuid(),
      client_id: user.id,
      type: body.type,
      title: body.title,
      description: body.description ?? null,
      budget_cap_xof: body.budget_cap_xof ?? null,
      location: body.location ?? null,
      deadline_at: body.deadline_at ?? null,
      status: 'published',
      details: (body.details as object) ?? {},
      client_pseudonym: user.pseudonym,
      created_at: new Date().toISOString(),
    } as unknown as ApiRequest & { client_id: string };
    db.requests.set(requestObj.id, requestObj);
    const { client_id: _cid, ...rest } = requestObj;
    return json(rest, 201);
  }),

  http.get(`${API}/requests/:id`, ({ request, params }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    const r = db.requests.get(String(params.id));
    if (!r) return json({ message: 'Demande introuvable.' }, 404);
    const { client_id: _cid, ...rest } = maskMaisonAddress(r, user);
    return json(rest);
  }),

  http.get(`${API}/requests/:id/offers`, ({ request, params }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    const offers = db.offers.filter((o) => o.request_id === params.id);
    return json({
      data: offers.map((o) => ({
        ...o,
        provider_rating: ratingForPseudonym(o.provider_pseudonym),
      })),
    });
  }),

  http.post(`${API}/requests/:id/offers`, async ({ request, params }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    if (user.status === 'restricted') return restrictedError();
    if (user.role !== 'provider') return forbidden('Rôle intervenant requis.');
    const profile = [...db.providerProfiles.values()].find(
      (p) => p.user_id === user.id && p.status === 'validated',
    );
    if (!profile) return forbidden('Profil intervenant non validé.');

    const body = (await request.json()) as {
      price_xof: number;
      delay_hours: number;
      note?: string;
    };
    if (!body.price_xof || body.price_xof <= 0)
      return validation({ price_xof: ['Prix strictement positif requis (FCFA).'] });
    if (!body.delay_hours || body.delay_hours <= 0)
      return validation({ delay_hours: ['Délai en heures requis.'] });
    if ((body.note ?? '').length > 1000) return validation({ note: ['1000 caractères maximum.'] });

    const r = db.requests.get(String(params.id));
    const existing = db.offers.find(
      (o) => o.request_id === params.id && o.provider_pseudonym === user.pseudonym,
    );
    if (existing) return json({ message: 'Vous avez déjà proposé une offre.' }, 409);

    const offer: Offer = {
      id: uuid(),
      request_id: String(params.id),
      provider_pseudonym: user.pseudonym,
      provider_rating: ratingForPseudonym(user.pseudonym),
      price_xof: body.price_xof,
      delay_hours: body.delay_hours,
      note: body.note?.trim() || null,
      status: 'proposed',
      created_at: new Date().toISOString(),
    };
    db.offers.push(offer);
    if (r) {
      notify(
        r.client_id,
        'offer_received',
        'Nouvelle offre reçue',
        `${user.pseudonym} a proposé ${offer.price_xof.toLocaleString('fr-FR')} FCFA pour « ${r.title} ».`,
        `/demandes/${r.id}/offres`,
      );
    }
    return json(offer, 201);
  }),

  http.post(`${API}/requests/:id/choose-offer`, async ({ request, params }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    if (user.status === 'restricted') return restrictedError();
    const r = db.requests.get(String(params.id));
    if (!r) return json({ message: 'Demande introuvable.' }, 404);
    if (r.client_id !== user.id) return forbidden('Seul le client peut choisir une offre.');

    const body = (await request.json()) as { offer_id: string };
    const offer = db.offers.find((o) => o.id === body.offer_id);
    if (!offer || offer.request_id !== params.id)
      return json({ message: 'Offre introuvable.' }, 404);

    // Idempotence : si une mission existe déjà pour cette demande, on la renvoie.
    const existing = [...db.missions.values()].find((m) => m.request_id === params.id);
    if (existing) return json(existing);

    offer.status = 'chosen';
    db.offers.forEach((o) => {
      if (o.request_id === params.id && o.id !== offer.id) o.status = 'rejected';
    });
    r.status = 'attributed';

    // Trouver le provider par pseudonyme.
    const provider = [...db.users.values()].find((u) => u.pseudonym === offer.provider_pseudonym);
    const mission = {
      id: uuid(),
      request_id: r.id,
      client_id: user.id,
      provider_id: provider?.id ?? '',
      status: 'attribuee' as MissionStatus,
      title: r.title,
      type: r.type,
      price_xof: offer.price_xof,
      counterparty_pseudonym: offer.provider_pseudonym,
      my_role: 'client' as const,
      // Le lieu est révélé aux deux parties une fois l'offre choisie :
      // adresse exacte pour une maison, point de livraison sinon.
      address:
        r.type === 'maison'
          ? ((r.details?.address as string | undefined) ?? null)
          : (r.location ?? null),
      request: (({ client_id: _cid, ...reqRest }) => reqRest)(r),
      steps: [
        missionStep('published', 'Demande publiée', r.created_at),
        missionStep(
          'attributed',
          `Offre de ${offer.provider_pseudonym} acceptée`,
          new Date().toISOString(),
        ),
      ],
      proofs: [],
      created_at: new Date().toISOString(),
    };
    db.missions.set(mission.id, mission);
    db.messages.set(mission.id, []);
    // Code de remise unique par mission, connu du client seul.
    db.deliveryCodes.set(mission.id, {
      code: `RD-${String((crypto.getRandomValues(new Uint32Array(1))[0]! % 9000) + 1000)}`,
      used: false,
      expires_at: new Date(Date.now() + 24 * 3600_000).toISOString(),
    });
    if (provider?.id) {
      notify(
        provider.id,
        'offer_accepted',
        'Votre offre a été acceptée',
        `Le client a choisi votre offre pour « ${r.title} » : ${offer.price_xof.toLocaleString('fr-FR')} FCFA.`,
        `/missions/${mission.id}`,
      );
    }
    const { client_id: _c, provider_id: _p, request: _r, ...publicMission } = mission;
    return json(publicMission);
  }),

  // ===== MISSIONS =====
  http.get(`${API}/missions`, ({ request }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    const url = new URL(request.url);
    const role = url.searchParams.get('role');
    const status = url.searchParams.get('status');
    let list = [...db.missions.values()].filter((m) =>
      role === 'client'
        ? m.client_id === user.id
        : role === 'provider'
          ? m.provider_id === user.id
          : true,
    );
    if (status) list = list.filter((m) => m.status === status);
    return json({
      data: list.map((m) => {
        const isClient = m.client_id === user.id;
        return {
          id: m.id,
          request_id: m.request_id,
          status: m.status,
          title: m.title,
          type: m.type,
          price_xof: m.price_xof,
          counterparty_pseudonym: isClient
            ? m.counterparty_pseudonym
            : (db.users.get(m.client_id)?.pseudonym ?? ''),
          my_role: isClient ? 'client' : 'provider',
          address: m.address ?? null,
          created_at: m.created_at,
        };
      }),
    });
  }),

  http.get(`${API}/missions/:id`, ({ request, params }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    const m = db.missions.get(String(params.id));
    if (!m) return json({ message: 'Mission introuvable.' }, 404);
    if (
      m.client_id !== user.id &&
      m.provider_id !== user.id &&
      !['manager', 'admin'].includes(user.role)
    )
      return forbidden('Vous ne participez pas à cette mission.');

    const isClient = m.client_id === user.id;
    const missionPayments = [...db.payments.values()].filter((p) => p.mission_id === m.id);
    const payment =
      missionPayments.find((p) => !['cloture', 'rembourse'].includes(p.state)) ??
      missionPayments.at(-1);
    const review = db.reviews.find((r) => r.mission_id === m.id);
    const { client_id: _c, provider_id: _p, request: _r, ...rest } = m;
    return json({
      ...rest,
      counterparty_pseudonym: isClient
        ? m.counterparty_pseudonym
        : (db.users.get(m.client_id)?.pseudonym ?? ''),
      my_role: isClient ? 'client' : 'provider',
      payment_state: payment?.state ?? null,
      request: m.request
        ? (({ client_id: _cid, ...reqRest }) => reqRest)(
            m.request as ApiRequest & { client_id?: string },
          )
        : null,
      review: review
        ? {
            id: review.id,
            rating: review.rating,
            comment: review.comment,
            author_pseudonym: db.users.get(review.author_id)?.pseudonym ?? '',
            created_at: review.created_at,
          }
        : null,
      milestones: m.request.details?.milestones ?? null,
    });
  }),

  http.post(`${API}/missions/:id/steps`, async ({ request, params }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    if (user.status === 'restricted') return restrictedError();
    const m = db.missions.get(String(params.id));
    if (!m) return json({ message: 'Mission introuvable.' }, 404);
    if (m.provider_id !== user.id) return forbidden("Seul l'intervenant déclare les étapes.");

    // Le front envoie du JSON (kind/note) ; multipart accepté aussi pour les uploads.
    const contentType = request.headers.get('Content-Type') ?? '';
    let kind = '';
    let note: string | null = null;
    if (contentType.includes('application/json')) {
      const body = (await request.json()) as { kind?: string; note?: string };
      kind = String(body.kind ?? '');
      note = body.note ?? null;
    } else {
      const form = await request.formData();
      kind = String(form.get('kind') ?? '');
      note = form.get('note') ? String(form.get('note')) : null;
    }
    const step = missionStep(kind, note, new Date().toISOString());
    m.steps.push(step);
    notify(
      missionCounterpartyId(m, user.id),
      'step',
      'Nouvelle étape',
      `${user.pseudonym} a déclaré « ${note ?? kind} » sur « ${m.title} ».`,
      `/missions/${m.id}`,
    );

    // Avance la mission selon l'étape déclarée.
    const map: Record<string, MissionStatus> = {
      in_progress: 'en_cours',
      proof_deposited: 'preuve_deposee',
      on_the_way: 'en_route',
      delivered: 'livree',
      confirmed: 'confirmee',
    };
    const next = kind ? map[kind] : undefined;
    if (next) m.status = next;
    return json(step, 201);
  }),

  // Compte rendu post-intervention (services/maison) : déposé une fois
  // par l'intervenant, visible par les deux parties.
  http.post(`${API}/missions/:id/report`, async ({ request, params }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    if (user.status === 'restricted') return restrictedError();
    const m = db.missions.get(String(params.id));
    if (!m) return json({ message: 'Mission introuvable.' }, 404);
    if (m.provider_id !== user.id) return forbidden("Seul l'intervenant dépose un compte rendu.");
    if (m.report) return json({ message: 'Un compte rendu existe déjà pour cette mission.' }, 409);
    if (['confirmee', 'annulee', 'livree'].includes(m.status))
      return json({ message: 'La mission est déjà clôturée côté livraison.' }, 409);

    const body = (await request.json()) as { body?: string };
    const text = (body.body ?? '').trim();
    if (text.length < 10) return validation({ body: ['10 caractères minimum.'] });
    if (text.length > 2000) return validation({ body: ['2000 caractères maximum.'] });

    m.report = { body: text, created_at: new Date().toISOString() };
    notify(
      m.client_id,
      'step',
      'Compte rendu disponible',
      `${user.pseudonym} a déposé le compte rendu de « ${m.title} ».`,
      `/missions/${m.id}`,
    );
    return json(m.report, 201);
  }),

  http.post(`${API}/missions/:id/proofs`, async ({ request, params }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    if (user.status === 'restricted') return restrictedError();
    const m = db.missions.get(String(params.id));
    if (!m || m.provider_id !== user.id) return forbidden("Seul l'intervenant dépose des preuves.");
    const form = await request.formData();
    const file = form.get('file') as File | null;
    if (!file) return validation({ file: ['Fichier requis.'] });
    if (file.size > 5 * 1024 * 1024) return validation({ file: ['Image trop lourde (max 5 Mo).'] });
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
      return validation({ file: ['Format accepté : JPEG, PNG ou WebP.'] });

    const proof = {
      id: uuid(),
      url: `mock://proofs/${uuid()}`,
      mime: file.type,
      size: file.size,
      taken_at: new Date().toISOString(),
      note: form.get('note') ? String(form.get('note')) : null,
    };
    m.proofs.push(proof);
    if (!m.steps.some((s) => s.kind === 'proof_deposited')) {
      m.steps.push(
        missionStep('proof_deposited', 'Preuve photo déposée', new Date().toISOString()),
      );
      m.status = 'preuve_deposee';
    }
    notify(
      m.client_id,
      'proof',
      'Preuve photo déposée',
      `Une preuve a été déposée sur « ${m.title} ».`,
      `/missions/${m.id}`,
    );
    return json(proof, 201);
  }),

  http.get(`${API}/missions/:id/delivery-code`, ({ request, params }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    const m = db.missions.get(String(params.id));
    if (!m || m.client_id !== user.id) return forbidden('Code réservé au client.');
    const dc = db.deliveryCodes.get(m.id) ?? {
      code: 'RD-0000',
      used: false,
      expires_at: new Date().toISOString(),
    };
    return json({ code: dc.code, expires_at: dc.expires_at });
  }),

  http.post(`${API}/missions/:id/delivery-code/verify`, async ({ request, params }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    const m = db.missions.get(String(params.id));
    if (!m || m.provider_id !== user.id) return forbidden("Seul l'intervenant saisit le code.");
    const body = (await request.json()) as { code: string };
    const dc = db.deliveryCodes.get(m.id);
    const attempts = (db.deliveryAttempts.get(m.id) ?? 0) + 1;
    db.deliveryAttempts.set(m.id, attempts);
    if (attempts > 5) return json({ message: 'Trop de tentatives. Contactez le support.' }, 422);
    if (dc?.expires_at && Date.parse(dc.expires_at) < Date.now())
      return json({ message: 'Code expiré — demandez un nouveau code au client.' }, 410);
    if (!dc || dc.used || dc.code !== body.code) {
      return json({ message: 'Code invalide.', attempts_left: 5 - attempts }, 422);
    }
    dc.used = true;
    m.status = 'livree';
    m.steps.push(missionStep('delivered', 'Code de remise validé', new Date().toISOString()));
    notify(
      m.client_id,
      'delivered',
      'Livraison confirmée',
      `Le code de remise a été validé pour « ${m.title} ».`,
      `/missions/${m.id}`,
    );
    const { client_id: _c, provider_id: _p, request: _r, ...rest } = m;
    return json(rest);
  }),

  // Annulation par le client, possible avant la mise en route.
  // Un paiement séquestré est alors remboursé.
  http.post(`${API}/missions/:id/cancel`, ({ request, params }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    if (user.status === 'restricted') return restrictedError();
    const m = db.missions.get(String(params.id));
    if (!m) return json({ message: 'Mission introuvable.' }, 404);
    if (m.client_id !== user.id) return forbidden('Seul le client peut annuler la mission.');
    if (!['attribuee', 'en_cours', 'preuve_deposee'].includes(m.status))
      return json(
        { message: 'Annulation impossible à ce stade — ouvrez un litige si besoin.' },
        409,
      );

    m.status = 'annulee';
    m.steps.push(
      missionStep('cancelled', 'Mission annulée par le client', new Date().toISOString()),
    );
    const payment = [...db.payments.values()].find((p) => p.mission_id === m.id);
    if (payment && ['sequestre', 'verse', 'attente_confirmation'].includes(payment.state)) {
      payment.state = 'rembourse';
      payment.timeline?.push({ state: 'rembourse', at: new Date().toISOString() });
    }
    notify(
      m.provider_id,
      'step',
      'Mission annulée',
      `Le client a annulé « ${m.title} ».`,
      `/missions/${m.id}`,
    );
    return json({ message: 'Mission annulée.' });
  }),

  http.post(`${API}/missions/:id/call-token`, ({ request, params }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    const m = db.missions.get(String(params.id));
    if (!m) return json({ message: 'Mission introuvable.' }, 404);
    if (m.client_id !== user.id && m.provider_id !== user.id)
      return forbidden('Appel réservé aux participants.');
    return json({
      token: 'mock-livekit-token',
      url: import.meta.env?.VITE_LIVEKIT_URL ?? 'ws://localhost:7880',
      room: `mission-${m.id}`,
      identity: user.pseudonym,
      expires_at: new Date(Date.now() + 600_000).toISOString(),
    });
  }),

  http.post(`${API}/missions/:id/review`, async ({ request, params }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    const m = db.missions.get(String(params.id));
    if (!m) return json({ message: 'Mission introuvable.' }, 404);
    if (m.client_id !== user.id) return forbidden('Seul le client peut laisser un avis.');
    if (m.status !== 'confirmee')
      return json({ message: 'Avis possible uniquement après clôture de la mission.' }, 409);
    if (db.reviews.some((r) => r.mission_id === m.id && r.author_id === user.id))
      return json({ message: 'Vous avez déjà laissé un avis.' }, 409);

    const body = (await request.json()) as { rating?: number; comment?: string };
    const rating = Number(body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5)
      return validation({ rating: ['Note entière entre 1 et 5 requise.'] });
    if (body.comment && body.comment.length > 1000)
      return validation({ comment: ['1000 caractères maximum.'] });

    const review = {
      id: uuid(),
      mission_id: m.id,
      author_id: user.id,
      rating,
      comment: body.comment ?? null,
      created_at: new Date().toISOString(),
    };
    db.reviews.push(review);
    notify(
      m.provider_id,
      'review',
      'Nouvel avis reçu',
      `${user.pseudonym} vous a laissé ${rating}/5 sur « ${m.title} ».`,
      `/missions/${m.id}`,
    );
    return json(
      {
        id: review.id,
        rating: review.rating,
        comment: review.comment,
        author_pseudonym: user.pseudonym,
        created_at: review.created_at,
      },
      201,
    );
  }),

  // ===== MESSAGES =====
  http.get(`${API}/missions/:id/messages`, ({ request, params }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    const m = db.missions.get(String(params.id));
    if (!m) return json({ message: 'Mission introuvable.' }, 404);
    const messages = db.messages.get(m.id) ?? [];
    const isClient = m.client_id === user.id;
    return json({
      data: messages.map((msg) => ({
        ...msg,
        is_mine: isClient
          ? msg.sender_pseudonym === user.pseudonym
          : msg.sender_pseudonym !== user.pseudonym,
      })),
    });
  }),

  http.post(`${API}/missions/:id/messages`, async ({ request, params }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    if (user.status === 'restricted') return restrictedError();
    const m = db.missions.get(String(params.id));
    if (!m) return json({ message: 'Mission introuvable.' }, 404);
    if (m.client_id !== user.id && m.provider_id !== user.id)
      return forbidden('Participant requis.');

    const body = (await request.json()) as { body: string };
    const text = String(body.body ?? '').trim();
    if (!text) return validation({ body: ['Message vide.'] });
    if (text.length > 2000) return validation({ body: ['2000 caractères maximum.'] });

    const detection = detectContact(text);
    const message: Message = {
      id: uuid(),
      sender_pseudonym: user.pseudonym,
      is_mine: true,
      body: detection.blocked ? MASK_WARNING : text,
      masked: detection.blocked,
      created_at: new Date().toISOString(),
    };

    if (detection.score > 0) {
      recordDetection(user);
      const kind = detection.blocked ? 'blocked_message' : 'masked_message';
      db.alerts.push({
        id: uuid(),
        user_pseudonym: user.pseudonym,
        mission_id: m.id,
        kind,
        score: detection.score,
        decision: detection.blocked ? 'blocked' : 'masked',
        status: 'open',
        created_at: new Date().toISOString(),
      });
      db.detectionEvents.push({
        id: uuid(),
        user_pseudonym: user.pseudonym,
        mission_id: m.id,
        normalized: detection.normalized,
        rule_hits: detection.rule_hits,
        score: detection.score,
        decision: detection.blocked ? 'blocked' : 'masked',
        created_at: new Date().toISOString(),
      });
      notifyManagers(
        detection.blocked ? 'Message bloqué' : 'Contact masqué',
        `${user.pseudonym} a tenté de partager une coordonnée dans la mission ${m.id.slice(0, 8)}… (score ${detection.score}).`,
      );
    }
    if (detection.blocked) {
      // Message bloqué : on n'enregistre que l'avertissement, pas le contenu.
      const list = db.messages.get(m.id) ?? [];
      list.push({ ...message, body: MASK_WARNING });
      db.messages.set(m.id, list);
      return json({ ...message, body: MASK_WARNING }, 201);
    }
    const list = db.messages.get(m.id) ?? [];
    list.push(message);
    db.messages.set(m.id, list);
    notify(
      missionCounterpartyId(m, user.id),
      'message',
      `Nouveau message de ${user.pseudonym}`,
      text.slice(0, 140),
      `/missions/${m.id}`,
    );
    return json(message, 201);
  }),

  // ===== PAYMENTS =====
  http.post(`${API}/payments`, async ({ request }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    if (user.status === 'restricted') return restrictedError();
    const idem = request.headers.get('Idempotency-Key');
    if (!idem) return json({ message: 'En-tête Idempotency-Key requis.' }, 422);
    if (db.idempotency.has(idem)) return json(db.idempotency.get(idem) as JsonBodyType, 201);

    const body = (await request.json()) as { mission_id: string; milestone_index?: number };
    const m = db.missions.get(body.mission_id);
    if (!m) return json({ message: 'Mission introuvable.' }, 404);
    if (m.client_id !== user.id) return forbidden('Seul le client paie.');

    const milestones = m.request.details?.milestones ?? [];
    const hasMilestones = milestones.length > 0;
    const payableStates = hasMilestones
      ? ['attribuee', 'en_cours', 'preuve_deposee', 'en_route', 'livree']
      : ['attribuee', 'en_cours', 'preuve_deposee'];
    if (!payableStates.includes(m.status)) {
      return json({ message: "La mission n'est pas payable dans cet état." }, 409);
    }

    const missionPayments = [...db.payments.values()].filter((p) => p.mission_id === m.id);

    if (hasMilestones) {
      // Paiement par jalon : index requis, dans l'ordre, un seul paiement par jalon.
      const idx = body.milestone_index;
      if (
        idx === undefined ||
        idx === null ||
        !Number.isInteger(idx) ||
        idx < 0 ||
        idx >= milestones.length
      ) {
        return validation({
          milestone_index: [`Index de jalon requis (0 à ${milestones.length - 1}).`],
        });
      }
      if (missionPayments.some((p) => p.milestone_index === idx)) {
        return json({ message: 'Ce jalon est déjà payé ou en cours de paiement.' }, 409);
      }
      // Séquentiel : tous les jalons précédents doivent être clôturés.
      for (let i = 0; i < idx; i++) {
        const prev = missionPayments.find((p) => p.milestone_index === i);
        if (!prev || prev.state !== 'cloture') {
          return json(
            { message: `Le jalon « ${milestones[i]!.label} » doit être clôturé avant.` },
            409,
          );
        }
      }
      const milestone = milestones[idx]!;
      const payment = {
        id: uuid(),
        mission_id: m.id,
        amount_xof: milestone.amount_xof,
        milestone_index: idx,
        milestone_label: milestone.label,
        state: 'sequestre' as PaymentState,
        reference: `PAY-${Date.now().toString(36).toUpperCase()}`,
        created_at: new Date().toISOString(),
        timeline: [
          { state: 'initie', at: new Date().toISOString() },
          { state: 'sequestre', at: new Date().toISOString() },
        ],
      };
      db.payments.set(payment.id, payment);
      db.idempotency.set(idem, payment);
      return json(payment, 201);
    }

    // Mission classique : un seul paiement global.
    const existing = missionPayments[0];
    if (existing) return json(existing, 201);

    const payment = {
      id: uuid(),
      mission_id: m.id,
      amount_xof: m.price_xof ?? 0,
      milestone_index: null,
      milestone_label: null,
      state: 'sequestre' as PaymentState,
      reference: `PAY-${Date.now().toString(36).toUpperCase()}`,
      created_at: new Date().toISOString(),
      timeline: [
        { state: 'initie', at: new Date().toISOString() },
        { state: 'sequestre', at: new Date().toISOString() },
      ],
    };
    db.payments.set(payment.id, payment);
    db.idempotency.set(idem, payment);
    notify(
      m.provider_id,
      'payment',
      'Paiement séquestré',
      `${payment.amount_xof.toLocaleString('fr-FR')} FCFA sont séquestrés pour « ${m.title} ».`,
      `/missions/${m.id}`,
    );
    return json(payment, 201);
  }),

  http.get(`${API}/payments`, ({ request }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    const url = new URL(request.url);
    const missionId = url.searchParams.get('mission_id');
    const payments = [...db.payments.values()]
      .filter((p) => p.mission_id === missionId)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
    if (!payments.length) return json({ message: 'Aucun paiement pour cette mission.' }, 404);
    const m = db.missions.get(payments[0]!.mission_id);
    if (
      m &&
      m.client_id !== user.id &&
      m.provider_id !== user.id &&
      !['manager', 'admin'].includes(user.role)
    )
      return forbidden('Paiement réservé aux participants.');
    return json({ data: payments });
  }),

  http.post(`${API}/payments/:id/confirm`, async ({ request, params }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    const payment = db.payments.get(String(params.id));
    if (!payment) return json({ message: 'Paiement introuvable.' }, 404);
    const m = db.missions.get(payment.mission_id);
    if (!m) return json({ message: 'Mission introuvable.' }, 404);

    const body = (await request.json()) as { otp: string };
    if (body.otp !== OTP_CODE) return json({ message: 'Code OTP invalide.' }, 422);

    const isClient = m.client_id === user.id;
    const isProvider = m.provider_id === user.id;

    if (isClient && payment.state === 'sequestre') {
      // Client confirme le versement → attente confirmation intervenant.
      payment.state = 'attente_confirmation';
      payment.timeline?.push({ state: 'verse', at: new Date().toISOString() });
      payment.timeline?.push({ state: 'attente_confirmation', at: new Date().toISOString() });
      notify(
        m.provider_id,
        'payment',
        'Versement en attente',
        `Le client a confirmé le versement de ${payment.amount_xof.toLocaleString('fr-FR')} FCFA pour « ${m.title} ».`,
        `/missions/${m.id}`,
      );
    } else if (isProvider && payment.state === 'attente_confirmation') {
      // Intervenant confirme la réception → clôturé.
      payment.state = 'cloture';
      payment.timeline?.push({ state: 'cloture', at: new Date().toISOString() });
      // En construction, la mission n'est « confirmée » qu'après le dernier jalon.
      const milestones = m.request.details?.milestones ?? [];
      const isLastMilestone =
        payment.milestone_index == null || payment.milestone_index >= milestones.length - 1;
      if (isLastMilestone || milestones.length === 0) m.status = 'confirmee';
      notify(
        m.client_id,
        'payment',
        'Paiement clôturé',
        `Le versement de ${payment.amount_xof.toLocaleString('fr-FR')} FCFA est clôturé pour « ${m.title} ».`,
        `/missions/${m.id}`,
      );
    } else {
      return json({ message: `Transition impossible depuis l'état « ${payment.state} ».` }, 422);
    }
    return json(payment);
  }),

  http.post(`${API}/payments/:id/dispute`, async ({ request, params }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    const payment = db.payments.get(String(params.id));
    if (!payment) return json({ message: 'Paiement introuvable.' }, 404);
    const body = (await request.json()) as { reason: string };
    if (!body.reason || body.reason.length < 10)
      return validation({ reason: ['Motif de 10 caractères minimum.'] });
    if (payment.state === 'cloture' || payment.state === 'litige')
      return json({ message: 'Litige non ouvert dans cet état.' }, 409);

    payment.state = 'litige';
    const disputeMission = db.missions.get(payment.mission_id);
    db.disputes.push({
      id: uuid(),
      payment_id: payment.id,
      mission_id: payment.mission_id,
      amount_xof: payment.amount_xof,
      reason: body.reason,
      opened_by_pseudonym: user.pseudonym,
      state: 'open',
      previous_status: disputeMission?.status ?? null,
      created_at: new Date().toISOString(),
    });
    if (disputeMission && !['confirmee', 'annulee', 'litige'].includes(disputeMission.status)) {
      disputeMission.status = 'litige';
    }
    for (const staff of db.users.values()) {
      if (staff.role === 'manager' || staff.role === 'admin') {
        notify(
          staff.id,
          'dispute',
          'Nouveau litige ouvert',
          `${user.pseudonym} conteste ${payment.amount_xof.toLocaleString('fr-FR')} FCFA${disputeMission ? ` sur « ${disputeMission.title} »` : ''}.`,
          '/gestion',
        );
      }
    }
    return json({ message: 'Litige ouvert.' }, 201);
  }),

  http.get(`${API}/payments/:id/receipt`, () => {
    return new HttpResponse('%PDF-1.4 mock', {
      status: 200,
      headers: { 'Content-Type': 'application/pdf' },
    });
  }),

  // ===== PROVIDERS =====
  http.post(`${API}/providers/me/profile`, async ({ request }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    if (user.status === 'restricted') return restrictedError();
    const form = await request.formData();
    const kind = String(form.get('kind') ?? '');
    const doc = form.get('fictive_doc') as File | null;
    if (!['livreur', 'prestataire', 'gardien'].includes(kind))
      return validation({ kind: ["Type d'intervenant invalide."] });
    if (!doc) return validation({ fictive_doc: ['Pièce fictive requise.'] });

    const profile = {
      id: uuid(),
      user_id: user.id,
      user_pseudonym: user.pseudonym,
      kind: kind as 'livreur' | 'prestataire' | 'gardien',
      status: 'pending' as const,
      created_at: new Date().toISOString(),
    };
    db.providerProfiles.set(profile.id, profile);
    return json(profile, 201);
  }),

  http.get(`${API}/providers/me`, ({ request }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    const profile = [...db.providerProfiles.values()].find((p) => p.user_id === user.id);
    if (!profile) return json({ message: 'Pas de profil intervenant.' }, 404);
    const { user_id: _u, decision: _d, ...rest } = profile;
    return json({ ...rest, rating_avg: ratingForProvider(user.id) });
  }),

  // ===== BACK-OFFICE =====
  http.get(`${API}/manager/providers`, ({ request }) => {
    const user = userFromRequest(request);
    if (!user || !['manager', 'admin'].includes(user.role))
      return forbidden('Rôle responsable requis.');
    return json({
      data: [...db.providerProfiles.values()]
        .filter((p) => p.status === 'pending')
        .map((p) => ({ ...p, rating_avg: ratingForProvider(p.user_id) })),
    });
  }),

  http.post(`${API}/manager/providers/:id/validate`, async ({ request, params }) => {
    const user = userFromRequest(request);
    if (!user || !['manager', 'admin'].includes(user.role))
      return forbidden('Rôle responsable requis.');
    const profile = db.providerProfiles.get(String(params.id));
    if (!profile) return json({ message: 'Profil introuvable.' }, 404);
    const body = (await request.json()) as {
      decision: 'validated' | 'rejected';
      motive?: string;
    };
    profile.status = body.decision;
    notify(
      profile.user_id,
      'provider_decision',
      body.decision === 'validated' ? 'Profil intervenant validé' : 'Profil intervenant rejeté',
      body.decision === 'validated'
        ? 'Votre profil a été validé : vous pouvez désormais déposer des offres.'
        : `Votre profil a été rejeté${body.motive ? ` : ${body.motive}` : '.'}`,
      '/intervenant',
    );
    return json({ message: 'Décision enregistrée.' });
  }),

  http.get(`${API}/manager/alerts`, ({ request }) => {
    const user = userFromRequest(request);
    if (!user || !['manager', 'admin'].includes(user.role))
      return forbidden('Rôle responsable requis.');
    return json({ data: db.alerts });
  }),

  http.patch(`${API}/manager/alerts/:id`, ({ request, params }) => {
    const user = userFromRequest(request);
    if (!user || !['manager', 'admin'].includes(user.role))
      return forbidden('Rôle responsable requis.');
    const alert = db.alerts.find((a) => a.id === String(params.id));
    if (!alert) return json({ message: 'Alerte introuvable.' }, 404);
    alert.status = 'handled';
    return json({ data: alert });
  }),

  http.get(`${API}/manager/disputes`, ({ request }) => {
    const user = userFromRequest(request);
    if (!user || !['manager', 'admin'].includes(user.role))
      return forbidden('Rôle responsable requis.');
    return json({ data: db.disputes.filter((d) => d.state === 'open') });
  }),

  http.post(`${API}/manager/disputes/:id/resolve`, async ({ request, params }) => {
    const user = userFromRequest(request);
    if (!user || !['manager', 'admin'].includes(user.role))
      return forbidden('Rôle responsable requis.');
    const dispute = db.disputes.find((d) => d.id === params.id);
    if (!dispute) return json({ message: 'Litige introuvable.' }, 404);
    const body = (await request.json()) as { decision: 'pay' | 'refund'; motive: string };
    if (!body.motive || body.motive.length < 10)
      return validation({ motive: ['Motif de 10 caractères minimum.'] });
    dispute.state = 'resolved';
    dispute.decision = body.decision;
    dispute.motive = body.motive;
    const payment = db.payments.get(dispute.payment_id);
    if (payment) payment.state = body.decision === 'pay' ? 'cloture' : 'rembourse';

    // La mission ressort du litige : clôturée si tout est payé, sinon
    // retour à son statut antérieur ; remboursée → annulée.
    const m = db.missions.get(dispute.mission_id);
    if (m) {
      if (body.decision === 'pay') {
        const allCloture = [...db.payments.values()]
          .filter((p) => p.mission_id === m.id)
          .every((p) => p.state === 'cloture');
        const prev = dispute.previous_status ?? (m.status === 'litige' ? 'livree' : m.status);
        // « confirmee » n'a de sens qu'après livraison ; sinon on restaure.
        m.status = allCloture && prev === 'livree' ? 'confirmee' : (prev as MissionStatus);
      } else {
        m.status = 'annulee';
      }
      const amount = payment?.amount_xof ?? dispute.amount_xof;
      const formatted = amount.toLocaleString('fr-FR');
      notify(
        m.client_id,
        'dispute',
        'Litige tranché',
        body.decision === 'pay'
          ? `Le litige sur « ${m.title} » est tranché : ${formatted} FCFA versés à l'intervenant.`
          : `Le litige sur « ${m.title} » est tranché : ${formatted} FCFA remboursés.`,
        `/missions/${m.id}`,
      );
      notify(
        m.provider_id,
        'dispute',
        'Litige tranché',
        body.decision === 'pay'
          ? `Le litige sur « ${m.title} » est tranché en votre faveur : ${formatted} FCFA versés.`
          : `Le litige sur « ${m.title} » est tranché : le client a été remboursé de ${formatted} FCFA.`,
        `/missions/${m.id}`,
      );
    }
    return json({ message: 'Litige tranché.' });
  }),

  http.get(`${API}/manager/users`, ({ request }) => {
    const user = userFromRequest(request);
    if (!user || user.role !== 'admin') return forbidden('Rôle administrateur requis.');
    return json({ data: [...db.users.values()].map(publicUser) });
  }),

  // ===== NOTIFICATIONS =====
  http.get(`${API}/notifications`, ({ request }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    const list = db.notifications
      .filter((n) => n.user_id === user.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map(({ user_id: _u, ...n }) => n);
    return json({ data: list });
  }),

  http.post(`${API}/notifications/:id/read`, ({ request, params }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    const n = db.notifications.find((x) => x.id === String(params.id));
    if (!n) return json({ message: 'Notification introuvable.' }, 404);
    if (n.user_id !== user.id) return forbidden("Notification d'un autre utilisateur.");
    n.read_at = new Date().toISOString();
    const { user_id: _u, ...rest } = n;
    return json(rest);
  }),

  http.post(`${API}/notifications/read-all`, ({ request }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    const nowIso = new Date().toISOString();
    for (const n of db.notifications) {
      if (n.user_id === user.id && !n.read_at) n.read_at = nowIso;
    }
    return json({ message: 'Notifications marquées lues.' });
  }),

  http.patch(`${API}/manager/users/:id/status`, async ({ request, params }) => {
    const user = userFromRequest(request);
    if (!user || user.role !== 'admin') return forbidden('Rôle administrateur requis.');
    const target = db.users.get(String(params.id));
    if (!target) return json({ message: 'Utilisateur introuvable.' }, 404);
    if (target.id === user.id) return forbidden('Vous ne pouvez pas modifier votre propre compte.');
    if (!['client', 'provider'].includes(target.role))
      return forbidden('Seuls les comptes client/intervenant sont restreignables.');

    const body = (await request.json()) as { status?: string; motive?: string };
    if (body.status !== 'active' && body.status !== 'restricted')
      return validation({ status: ['Statut invalide (active|restricted).'] });
    if (body.status === 'restricted' && (body.motive ?? '').trim().length < 10)
      return validation({ motive: ['Motif de 10 caractères minimum.'] });

    target.status = body.status;
    logRestriction(
      target,
      body.status === 'restricted' ? 'restricted' : 'reactivated',
      body.motive?.trim() || null,
      user.pseudonym,
    );
    return json(publicUser(target));
  }),

  // Supervision (US18) : indicateurs agrégés + journal de détection.
  http.get(`${API}/manager/supervision`, ({ request }) => {
    const user = userFromRequest(request);
    if (!user || !['manager', 'admin'].includes(user.role))
      return forbidden('Rôle responsable requis.');

    const users = [...db.users.values()];
    const payments = [...db.payments.values()];
    const sevenDaysAgo = Date.now() - 7 * 24 * 3600_000;
    const risky = new Map<string, { detections: number; last_score: number }>();
    for (const d of db.detectionEvents) {
      const r = risky.get(d.user_pseudonym) ?? { detections: 0, last_score: 0 };
      r.detections += 1;
      r.last_score = Math.max(r.last_score, d.score);
      risky.set(d.user_pseudonym, r);
    }

    return json({
      stats: {
        users_total: users.length,
        users_active: users.filter((u) => u.status === 'active').length,
        users_restricted: users.filter((u) => u.status === 'restricted').length,
        requests_open: [...db.requests.values()].filter((r) => r.status === 'published').length,
        missions_active: [...db.missions.values()].filter(
          (m) => !['confirmee', 'annulee'].includes(m.status),
        ).length,
        payments_sequestre_xof: payments
          .filter((p) => ['sequestre', 'attente_confirmation'].includes(p.state))
          .reduce((s, p) => s + p.amount_xof, 0),
        payments_cloture_xof: payments
          .filter((p) => p.state === 'cloture')
          .reduce((s, p) => s + p.amount_xof, 0),
        alerts_open: db.alerts.filter((a) => a.status === 'open').length,
        disputes_open: db.disputes.filter((d) => d.state === 'open').length,
        detections_7d: db.detectionEvents.filter(
          (d) => new Date(d.created_at).getTime() >= sevenDaysAgo,
        ).length,
      },
      detections: [...db.detectionEvents]
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 50),
      risky_users: [...risky.entries()]
        .map(([user_pseudonym, v]) => ({ user_pseudonym, ...v }))
        .sort((a, b) => b.detections - a.detections)
        .slice(0, 5),
    });
  }),

  // ===== PUSH =====
  http.post(`${API}/push/subscriptions`, async ({ request }) => {
    const user = userFromRequest(request);
    if (!user) return json({ message: 'Non authentifié.' }, 401);
    const body = (await request.json()) as unknown;
    db.pushSubscriptions.push(body);
    return json({ message: 'Abonnement enregistré.' }, 201);
  }),

  // Reset utilitaire pour les tests.
  http.post(`${API}/__test/reset`, () => {
    resetDb();
    return json({ ok: true });
  }),
];
