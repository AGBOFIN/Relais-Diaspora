import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { handlers } from '../mocks/handlers';
import { resetDb } from '../mocks/db';
import { getSession, setSession } from '../lib/session';
import { api } from '../lib/api';

const server = setupServer(...handlers);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  resetDb();
});
afterAll(() => server.close());

async function loginAs(email: string) {
  const challenge = await api<{ challenge_id: string }>(`/auth/login`, {
    method: 'POST',
    body: { email, password: 'Demo#2026' },
  });
  const session = await api<{ token: string; user: { id: string; role: string } }>(
    `/auth/otp/verify`,
    { method: 'POST', body: { challenge_id: challenge.challenge_id, code: '000000' } },
  );
  setSession({ token: session.token, token_type: 'Bearer', user: session.user as never });
  return session;
}

describe('API simulée (MSW)', () => {
  it('login + OTP 000000 retourne un jeton et un user sans email', async () => {
    const session = await loginAs('client@demo.test');
    expect(session.token).toBeTruthy();
    expect(session.user).not.toHaveProperty('email');
    expect(session.user).not.toHaveProperty('phone');
  });

  it('login avec mauvais mot de passe → 401', async () => {
    await expect(
      api(`/auth/login`, {
        method: 'POST',
        body: { email: 'client@demo.test', password: 'mauvais' },
      }),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('OTP incorrect → 401 avec tentatives restantes', async () => {
    const challenge = await api<{ challenge_id: string }>(`/auth/login`, {
      method: 'POST',
      body: { email: 'client@demo.test', password: 'Demo#2026' },
    });
    await expect(
      api(`/auth/otp/verify`, {
        method: 'POST',
        body: { challenge_id: challenge.challenge_id, code: '111111' },
      }),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('le chat masque les coordonnées (règle n°1+2)', async () => {
    await loginAs('client@demo.test');
    const missions = await api<{ data: { id: string }[] }>(`/missions?role=client`);
    const missionId = missions.data[0]!.id;

    const msg = await api<{ masked: boolean; body: string }>(`/missions/${missionId}/messages`, {
      method: 'POST',
      body: { body: 'Mon numéro est +228 90 12 34 56' },
    });
    expect(msg.masked).toBe(true);
    expect(msg.body).toContain('coordonnées ne sont pas autorisées');
    expect(msg.body).not.toContain('90 12 34 56');
  });

  it('détection : alerte notifie le responsable, qui peut la marquer traitée', async () => {
    // Un client envoie un message masqué → alerte + notification manager.
    await loginAs('client@demo.test');
    const missions = await api<{ data: { id: string }[] }>(`/missions?role=client`);
    const missionId = missions.data[0]!.id;
    await api(`/missions/${missionId}/messages`, {
      method: 'POST',
      body: { body: 'Écris-moi sur whatsapp mon contact' },
    });

    await loginAs('responsable@demo.test');
    const notifications = await api<{ data: { type: string; title: string }[] }>(`/notifications`);
    expect(
      notifications.data.some((n) => n.type === 'alert' && /bloqué|masqué/.test(n.title)),
    ).toBe(true);

    // Le responsable marque l'alerte comme traitée.
    const alerts = await api<{ data: { id: string; status: string; kind: string }[] }>(
      `/manager/alerts`,
    );
    const open = alerts.data.find((a) => a.status === 'open')!;
    const patched = await api<{ data: { status: string } }>(`/manager/alerts/${open.id}`, {
      method: 'PATCH',
    });
    expect(patched.data.status).toBe('handled');

    // Un intervenant ne peut pas traiter les alertes.
    await loginAs('livreur@demo.test');
    await expect(api(`/manager/alerts/${open.id}`, { method: 'PATCH' })).rejects.toMatchObject({
      status: 403,
    });
  });

  it('un message normal passe sans masquage', async () => {
    await loginAs('client@demo.test');
    const missions = await api<{ data: { id: string }[] }>(`/missions?role=client`);
    const missionId = missions.data[0]!.id;
    const msg = await api<{ masked: boolean; body: string }>(`/missions/${missionId}/messages`, {
      method: 'POST',
      body: { body: 'Bonjour, le marché est-il accessible ?' },
    });
    expect(msg.masked).toBe(false);
    expect(msg.body).toContain('marché');
  });

  it('paiement : Idempotency-Key obligatoire, double appel = un seul paiement', async () => {
    await loginAs('client@demo.test');
    const missions = await api<{ data: { id: string }[] }>(`/missions?role=client`);
    const missionId = missions.data[0]!.id;

    // Sans clé → 422
    await expect(
      api(`/payments`, { method: 'POST', body: { mission_id: missionId } }),
    ).rejects.toMatchObject({ status: 422 });

    // Avec clé → 201, état séquestre
    const p1 = await api<{ id: string; state: string }>(`/payments`, {
      method: 'POST',
      body: { mission_id: missionId },
      idempotencyKey: 'test-key-123',
    });
    expect(p1.state).toBe('sequestre');

    // Même clé → même paiement (pas de doublon)
    const p2 = await api<{ id: string }>(`/payments`, {
      method: 'POST',
      body: { mission_id: missionId },
      idempotencyKey: 'test-key-123',
    });
    expect(p2.id).toBe(p1.id);
  });

  it('code de remise : mauvais code refusé, bon code = livraison, un seul usage', async () => {
    // Login comme livreur (provider de la mission seedée)
    await loginAs('livreur@demo.test');
    const missions = await api<{ data: { id: string }[] }>(`/missions?role=provider`);
    const missionId = missions.data[0]!.id;

    await expect(
      api(`/missions/${missionId}/delivery-code/verify`, {
        method: 'POST',
        body: { code: 'MAUVAIS' },
      }),
    ).rejects.toMatchObject({ status: 422 });

    const ok = await api<{ status: string }>(`/missions/${missionId}/delivery-code/verify`, {
      method: 'POST',
      body: { code: 'RD-4821' },
    });
    expect(ok.status).toBe('livree');

    // Réutilisation refusée
    await expect(
      api(`/missions/${missionId}/delivery-code/verify`, {
        method: 'POST',
        body: { code: 'RD-4821' },
      }),
    ).rejects.toMatchObject({ status: 422 });
  });

  // NB : l'upload multipart (POST /missions/:id/proofs) n'est pas testable
  // en jsdom — FormData/File y sont ceux de jsdom et undici n'émet pas de
  // vrai multipart/form-data. Couvert par le parcours e2e/navigateur.

  it('accès back-office refusé au rôle client', async () => {
    await loginAs('client@demo.test');
    await expect(api(`/manager/alerts`)).rejects.toMatchObject({ status: 403 });
    await expect(api(`/manager/disputes`)).rejects.toMatchObject({ status: 403 });
  });

  it('le responsable voit les alertes et peut trancher un litige', async () => {
    await loginAs('responsable@demo.test');
    const alerts = await api<{ data: unknown[] }>(`/manager/alerts`);
    expect(alerts.data.length).toBeGreaterThan(0);
    const disputes = await api<{ data: { id: string; mission_id: string }[] }>(`/manager/disputes`);
    expect(disputes.data.length).toBeGreaterThan(0);
    const dispute = disputes.data[0]!;
    await api(`/manager/disputes/${dispute.id}/resolve`, {
      method: 'POST',
      body: { decision: 'pay', motive: 'Preuves suffisantes pour le versement.' },
    });

    // La mission sort du litige (retour à son statut antérieur, la mission
    // n'avait pas été livrée) et les deux parties sont notifiées.
    const mission = await api<{ status: string }>(`/missions/${dispute.mission_id}`);
    expect(mission.status).toBe('en_cours');
    await loginAs('client@demo.test');
    const notifs = await api<{ data: { type: string; title: string }[] }>(`/notifications`);
    expect(notifs.data.some((n) => n.type === 'dispute' && n.title === 'Litige tranché')).toBe(
      true,
    );
  });

  it('supervision : indicateurs + journal de détection, refusé au client', async () => {
    await loginAs('responsable@demo.test');
    const sup = await api<{
      stats: { users_total: number; alerts_open: number; detections_7d: number };
      detections: { rule_hits: string[]; decision: string }[];
      risky_users: { user_pseudonym: string; detections: number }[];
    }>(`/manager/supervision`);
    expect(sup.stats.users_total).toBeGreaterThan(0);
    expect(sup.detections.length).toBeGreaterThan(0);
    expect(sup.detections[0]).toHaveProperty('rule_hits');
    expect(sup.risky_users.length).toBeGreaterThan(0);

    setSession(null);
    await loginAs('client@demo.test');
    await expect(api(`/manager/supervision`)).rejects.toMatchObject({ status: 403 });
  });

  it('avis : dépôt après clôture, visible dans la mission, un seul avis', async () => {
    // L'intervenant mène la mission seedée jusqu'à confirmee.
    await loginAs('livreur@demo.test');
    const providerMissions = await api<{ data: { id: string }[] }>(`/missions?role=provider`);
    const missionId = providerMissions.data[0]!.id;
    await api(`/missions/${missionId}/steps`, {
      method: 'POST',
      body: { kind: 'delivered' },
    });
    await api(`/missions/${missionId}/steps`, {
      method: 'POST',
      body: { kind: 'confirmed' },
    });

    // Le client dépose un avis.
    await loginAs('client@demo.test');
    const review = await api<{ rating: number; author_pseudonym: string }>(
      `/missions/${missionId}/review`,
      { method: 'POST', body: { rating: 4, comment: 'Bon travail.' } },
    );
    expect(review.rating).toBe(4);
    expect(review.author_pseudonym).toBe('Afi');

    // L'avis est exposé dans le détail de la mission.
    const detail = await api<{ review?: { rating: number; comment?: string | null } | null }>(
      `/missions/${missionId}`,
    );
    expect(detail.review?.rating).toBe(4);
    expect(detail.review?.comment).toBe('Bon travail.');

    // Un seul avis par mission.
    await expect(
      api(`/missions/${missionId}/review`, { method: 'POST', body: { rating: 5 } }),
    ).rejects.toMatchObject({ status: 409 });

    // La note moyenne de l'intervenant remonte via /auth/me.
    const session = await loginAs('livreur@demo.test');
    expect(session.user).toMatchObject({ rating_avg: 4.5 });
  });

  it('notifications : étape de l’intervenant notifie le client, lecture groupée', async () => {
    // Le client a des notifications seedées non lues.
    await loginAs('client@demo.test');
    const seeded = await api<{ data: { read_at: string | null }[] }>(`/notifications`);
    expect(seeded.data.some((n) => !n.read_at)).toBe(true);

    // L'intervenant déclare une étape → le client est notifié.
    await loginAs('livreur@demo.test');
    const missions = await api<{ data: { id: string }[] }>(`/missions?role=provider`);
    await api(`/missions/${missions.data[0]!.id}/steps`, {
      method: 'POST',
      body: { kind: 'in_progress', note: 'Je suis au marché' },
    });

    await loginAs('client@demo.test');
    const after = await api<{
      data: { id: string; type: string; link: string | null; read_at: string | null }[];
    }>(`/notifications`);
    const stepNotif = after.data.find((n) => n.type === 'step');
    expect(stepNotif).toBeTruthy();
    expect(stepNotif!.link).toContain('/missions/');
    expect(stepNotif!.read_at).toBeNull();

    // Marquer tout comme lu.
    await api(`/notifications/read-all`, { method: 'POST' });
    const read = await api<{ data: { read_at: string | null }[] }>(`/notifications`);
    expect(read.data.every((n) => n.read_at !== null)).toBe(true);
  });

  it('notifications : lecture d’une notification d’un autre utilisateur refusée', async () => {
    // Récupère l'id d'une notification du livreur.
    await loginAs('livreur@demo.test');
    const mine = await api<{ data: { id: string }[] }>(`/notifications`);
    const foreignId = mine.data[0]!.id;

    // Le client tente de la marquer lue → 403.
    await loginAs('client@demo.test');
    await expect(api(`/notifications/${foreignId}/read`, { method: 'POST' })).rejects.toMatchObject(
      { status: 403 },
    );
  });

  it('paiement par jalons : ordre séquentiel, montants dédiés, un paiement par jalon', async () => {
    // Le client choisit l'offre Kofi sur la demande « Rénovation chambre » (construction).
    await loginAs('client@demo.test');
    const requests = await api<{ data: { id: string; title: string }[] }>(`/requests`);
    const conso = requests.data.find((r) => r.title === 'Rénovation chambre')!;
    const offers = await api<{ data: { id: string }[] }>(`/requests/${conso.id}/offers`);
    const mission = await api<{ id: string }>(`/requests/${conso.id}/choose-offer`, {
      method: 'POST',
      body: { offer_id: offers.data[0]!.id },
      idempotencyKey: 'test-choose-conso',
    });

    // Le détail expose les 3 jalons.
    const detail = await api<{ milestones: { label: string; amount_xof: number }[] | null }>(
      `/missions/${mission.id}`,
    );
    expect(detail.milestones?.length).toBe(3);

    // Sans milestone_index → 422 ; index 2 avant le jalon 0 → 409.
    await expect(
      api(`/payments`, {
        method: 'POST',
        body: { mission_id: mission.id },
        idempotencyKey: 'test-pay-noidx',
      }),
    ).rejects.toMatchObject({ status: 422 });
    await expect(
      api(`/payments`, {
        method: 'POST',
        body: { mission_id: mission.id, milestone_index: 2 },
        idempotencyKey: 'test-pay-idx2',
      }),
    ).rejects.toMatchObject({ status: 409 });

    // Jalon 0 : montant du jalon, état séquestre.
    const p0 = await api<{
      id: string;
      amount_xof: number;
      milestone_label: string;
      state: string;
    }>(`/payments`, {
      method: 'POST',
      body: { mission_id: mission.id, milestone_index: 0 },
      idempotencyKey: 'test-pay-j0',
    });
    expect(p0.amount_xof).toBe(40000);
    expect(p0.milestone_label).toBe('Préparation');
    expect(p0.state).toBe('sequestre');

    // Doublon sur le même jalon → 409.
    await expect(
      api(`/payments`, {
        method: 'POST',
        body: { mission_id: mission.id, milestone_index: 0 },
        idempotencyKey: 'test-pay-j0-bis',
      }),
    ).rejects.toMatchObject({ status: 409 });

    // GET /payments retourne la liste.
    const list = await api<{ data: { milestone_index: number | null }[] }>(
      `/payments?mission_id=${mission.id}`,
    );
    expect(list.data.length).toBe(1);

    // Cycle de confirmation : client (versement) puis intervenant (réception).
    await api(`/payments/${p0.id}/confirm`, { method: 'POST', body: { otp: '000000' } });
    await loginAs('livreur@demo.test');
    const confirmed = await api<{ state: string }>(`/payments/${p0.id}/confirm`, {
      method: 'POST',
      body: { otp: '000000' },
    });
    expect(confirmed.state).toBe('cloture');

    // Le jalon 1 devient payable (montant 60 000).
    await loginAs('client@demo.test');
    const p1 = await api<{ amount_xof: number; milestone_label: string }>(`/payments`, {
      method: 'POST',
      body: { mission_id: mission.id, milestone_index: 1 },
      idempotencyKey: 'test-pay-j1',
    });
    expect(p1.amount_xof).toBe(60000);
    expect(p1.milestone_label).toBe('Peinture');
  });

  it('restriction admin : motif requis, actions bloquées, réactivation', async () => {
    await loginAs('admin@demo.test');
    const users = await api<{ data: { id: string; pseudonym: string; status: string }[] }>(
      `/manager/users`,
    );
    const target = users.data.find((u) => u.pseudonym === 'Afi')!;

    // Motif trop court → 422.
    await expect(
      api(`/manager/users/${target.id}/status`, {
        method: 'PATCH',
        body: { status: 'restricted', motive: 'court' },
      }),
    ).rejects.toMatchObject({ status: 422 });

    // Restreindre le client.
    const restricted = await api<{ status: string }>(`/manager/users/${target.id}/status`, {
      method: 'PATCH',
      body: { status: 'restricted', motive: 'Récidive de détection de contacts.' },
    });
    expect(restricted.status).toBe('restricted');

    // Le client restreint ne peut plus publier de demande.
    await loginAs('client@demo.test');
    await expect(
      api(`/requests`, { method: 'POST', body: { type: 'course', title: 'Test restreint' } }),
    ).rejects.toMatchObject({ status: 403 });
    // …mais peut toujours consulter.
    const missions = await api<{ data: unknown[] }>(`/missions?role=client`);
    expect(missions.data.length).toBeGreaterThan(0);

    // Réactiver → les actions repartent.
    await loginAs('admin@demo.test');
    await api(`/manager/users/${target.id}/status`, {
      method: 'PATCH',
      body: { status: 'active' },
    });
    await loginAs('client@demo.test');
    const created = await api<{ id: string }>(`/requests`, {
      method: 'POST',
      body: { type: 'course', title: 'Demande après réactivation' },
    });
    expect(created.id).toBeTruthy();
  });

  it('récidive : 3 détections de contact sous 7 jours → restriction automatique', async () => {
    await loginAs('client@demo.test');
    const missions = await api<{ data: { id: string }[] }>(`/missions?role=client`);
    const missionId = missions.data[0]!.id;

    for (let i = 0; i < 3; i++) {
      await api(`/missions/${missionId}/messages`, {
        method: 'POST',
        body: { body: `Mon numéro est +228 90 00 00 0${i}` },
      });
    }

    const me = await api<{ status: string }>(`/auth/me`);
    expect(me.status).toBe('restricted');

    // Le compte restreint ne peut plus écrire.
    await expect(
      api(`/missions/${missionId}/messages`, { method: 'POST', body: { body: 'Encore un essai' } }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('session : persistée en sessionStorage et purgée à la déconnexion', async () => {
    await loginAs('client@demo.test');
    const raw = sessionStorage.getItem('relais-diaspora.session');
    expect(raw).toBeTruthy();
    expect(raw).toContain('demo-token');

    setSession(null);
    expect(sessionStorage.getItem('relais-diaspora.session')).toBeNull();
    expect(getSession()).toBeNull();
  });

  it('GET /missions/:id ne fuit ni email ni téléphone', async () => {
    await loginAs('client@demo.test');
    const missions = await api<{ data: { id: string }[] }>(`/missions?role=client`);
    const detail = await api<Record<string, unknown>>(`/missions/${missions.data[0]!.id}`);
    const serialized = JSON.stringify(detail);
    expect(serialized).not.toContain('@demo.test');
    expect(serialized).not.toMatch(/\+228|\b90\s?\d{2}\s?\d{2}\s?\d{2}\b/);
  });

  it('inscription : le compte créé à l’OTP est réutilisable (mot de passe conservé)', async () => {
    const email = `nouveau-${Date.now()}@test.dev`;
    const challenge = await api<{ challenge_id: string }>(`/auth/register`, {
      method: 'POST',
      body: {
        pseudonym: 'Nouveau',
        email,
        password: 'Demo#2026',
        password_confirmation: 'Demo#2026',
        consent: true,
        role_hint: 'client',
      },
    });
    const session = await api<{ user: { pseudonym: string } }>(`/auth/otp/verify`, {
      method: 'POST',
      body: { challenge_id: challenge.challenge_id, code: '000000' },
    });
    expect(session.user.pseudonym).toBe('Nouveau');

    // Le compte peut se reconnecter avec ses identifiants.
    setSession(null);
    const relogin = await loginAs(email);
    expect(relogin.user).toMatchObject({ pseudonym: 'Nouveau' });
  });

  it('suppression de compte : 409 avec mission active, 204 puis 401 sinon', async () => {
    // Le client démo a des missions en cours → refus.
    await loginAs('client@demo.test');
    await expect(api(`/auth/me`, { method: 'DELETE' })).rejects.toMatchObject({ status: 409 });

    // Un compte neuf sans mission peut être supprimé.
    const email = `a-effacer-${Date.now()}@test.dev`;
    const challenge = await api<{ challenge_id: string }>(`/auth/register`, {
      method: 'POST',
      body: {
        pseudonym: 'A-effacer',
        email,
        password: 'Demo#2026',
        password_confirmation: 'Demo#2026',
        consent: true,
      },
    });
    const fresh = await api<{ token: string; user: unknown }>(`/auth/otp/verify`, {
      method: 'POST',
      body: { challenge_id: challenge.challenge_id, code: '000000' },
    });
    setSession({
      token: fresh.token,
      token_type: 'Bearer',
      user: fresh.user as never,
    });
    await api(`/auth/me`, { method: 'DELETE' });
    await expect(api(`/auth/me`)).rejects.toMatchObject({ status: 401 });
  });

  it('compte rendu : déposé une fois par l’intervenant, visible dans la mission', async () => {
    // Mission seedée du livreur (en cours).
    await loginAs('livreur@demo.test');
    const missions = await api<{ data: { id: string }[] }>(`/missions?role=provider`);
    const missionId = missions.data[0]!.id;

    // Le client ne peut pas déposer.
    await loginAs('client@demo.test');
    await expect(
      api(`/missions/${missionId}/report`, {
        method: 'POST',
        body: { body: 'Client ne doit pas.' },
      }),
    ).rejects.toMatchObject({ status: 403 });

    // Trop court → 422.
    await loginAs('livreur@demo.test');
    await expect(
      api(`/missions/${missionId}/report`, { method: 'POST', body: { body: 'court' } }),
    ).rejects.toMatchObject({ status: 422 });

    // Dépôt valide → visible dans le détail pour les deux parties.
    const report = await api<{ body: string }>(`/missions/${missionId}/report`, {
      method: 'POST',
      body: { body: 'Robinetterie remplacée, test OK.' },
    });
    expect(report.body).toContain('Robinetterie');

    await loginAs('client@demo.test');
    const detail = await api<{ report: { body: string } | null }>(`/missions/${missionId}`);
    expect(detail.report?.body).toContain('Robinetterie');

    // Un second dépôt → 409.
    await loginAs('livreur@demo.test');
    await expect(
      api(`/missions/${missionId}/report`, {
        method: 'POST',
        body: { body: 'Un second compte rendu.' },
      }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('maison : l’adresse exacte est masquée avant le choix d’offre', async () => {
    // Le client voit sa propre adresse.
    await loginAs('client@demo.test');
    const mine = await api<{
      data: { id: string; type: string; details?: Record<string, unknown> }[];
    }>(`/requests?mine=true`);
    const own = mine.data.find((r) => r.type === 'maison');
    expect(own!.details?.address).toBeTruthy();

    // L'intervenant ne voit pas l'adresse tant que l'annonce est publiée.
    await loginAs('livreur@demo.test');
    const market = await api<{
      data: { id: string; type: string; details?: Record<string, unknown> }[];
    }>(`/requests`);
    const m = market.data.find((r) => r.type === 'maison');
    expect(m).toBeTruthy();
    expect(m!.details?.address).toBeUndefined();

    const detail = await api<{ details?: Record<string, unknown> }>(`/requests/${m!.id}`);
    expect(detail.details?.address).toBeUndefined();
    // …mais voit la période et les tâches.
    expect(detail.details?.tasks).toBeTruthy();
  });

  it('annulation : le client annule avant la route, le remboursement suit', async () => {
    // L'intervenant ne peut pas annuler.
    await loginAs('livreur@demo.test');
    const providerMissions = await api<{ data: { id: string; status: string }[] }>(
      `/missions?role=provider`,
    );
    const active = providerMissions.data.find((m) => m.status === 'en_cours')!;
    await expect(api(`/missions/${active.id}/cancel`, { method: 'POST' })).rejects.toMatchObject({
      status: 403,
    });

    // Le client annule sa mission en cours → statut annulée.
    await loginAs('client@demo.test');
    const clientMissions = await api<{ data: { id: string; status: string }[] }>(
      `/missions?role=client`,
    );
    const mine = clientMissions.data.find((m) => m.status === 'en_cours')!;
    await api(`/missions/${mine.id}/cancel`, { method: 'POST' });
    const after = await api<{ status: string }>(`/missions/${mine.id}`);
    expect(after.status).toBe('annulee');

    // Un second essai → 409.
    await expect(api(`/missions/${mine.id}/cancel`, { method: 'POST' })).rejects.toMatchObject({
      status: 409,
    });
  });

  it('remise : code unique généré à la mission, un seul usage', async () => {
    // Le client choisit l'offre Kofi → nouvelle mission avec code généré.
    await loginAs('client@demo.test');
    const requests = await api<{ data: { id: string; title: string }[] }>(`/requests`);
    const conso = requests.data.find((r) => r.title === 'Rénovation chambre')!;
    const offers = await api<{ data: { id: string }[] }>(`/requests/${conso.id}/offers`);
    const mission = await api<{ id: string }>(`/requests/${conso.id}/choose-offer`, {
      method: 'POST',
      body: { offer_id: offers.data[0]!.id },
      idempotencyKey: 'test-choose-remise',
    });

    // Le client récupère son code (pas RD-0000).
    const dc = await api<{ code: string; expires_at: string }>(
      `/missions/${mission.id}/delivery-code`,
    );
    expect(dc.code).toMatch(/^RD-\d{4}$/);
    expect(dc.code).not.toBe('RD-0000');

    // Mauvais code → 422 avec tentatives restantes ; bon code → livrée.
    await loginAs('livreur@demo.test');
    await expect(
      api(`/missions/${mission.id}/delivery-code/verify`, {
        method: 'POST',
        body: { code: 'RD-0000' },
      }),
    ).rejects.toMatchObject({ status: 422 });
    const delivered = await api<{ status: string }>(
      `/missions/${mission.id}/delivery-code/verify`,
      { method: 'POST', body: { code: dc.code } },
    );
    expect(delivered.status).toBe('livree');

    // Usage unique : une seconde validation échoue.
    await expect(
      api(`/missions/${mission.id}/delivery-code/verify`, {
        method: 'POST',
        body: { code: dc.code },
      }),
    ).rejects.toMatchObject({ status: 422 });
  });
});
