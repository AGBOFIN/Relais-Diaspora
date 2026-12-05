import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { handlers } from '../mocks/handlers';
import { resetDb } from '../mocks/db';
import { setSession } from '../lib/session';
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

  it('accès back-office refusé au rôle client', async () => {
    await loginAs('client@demo.test');
    await expect(api(`/manager/alerts`)).rejects.toMatchObject({ status: 403 });
    await expect(api(`/manager/disputes`)).rejects.toMatchObject({ status: 403 });
  });

  it('le responsable voit les alertes et peut trancher un litige', async () => {
    await loginAs('responsable@demo.test');
    const alerts = await api<{ data: unknown[] }>(`/manager/alerts`);
    expect(alerts.data.length).toBeGreaterThan(0);
    const disputes = await api<{ data: { id: string }[] }>(`/manager/disputes`);
    expect(disputes.data.length).toBeGreaterThan(0);
    await api(`/manager/disputes/${disputes.data[0]!.id}/resolve`, {
      method: 'POST',
      body: { decision: 'pay', motive: 'Preuves suffisantes pour le versement.' },
    });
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

  it('GET /missions/:id ne fuit ni email ni téléphone', async () => {
    await loginAs('client@demo.test');
    const missions = await api<{ data: { id: string }[] }>(`/missions?role=client`);
    const detail = await api<Record<string, unknown>>(`/missions/${missions.data[0]!.id}`);
    const serialized = JSON.stringify(detail);
    expect(serialized).not.toContain('@demo.test');
    expect(serialized).not.toMatch(/\+228|\b90\s?\d{2}\s?\d{2}\s?\d{2}\b/);
  });
});
