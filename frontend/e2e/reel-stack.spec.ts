import { test, expect, type Page } from '@playwright/test';

// Parcours contre la VRAIE pile Docker Compose — aucun mock.
// Prérequis : `docker compose up -d` puis le frontend buildé servi sur
// PW_BASE_URL (ex. http://localhost:18081). Lancer via :
//   PW_REAL_API=1 PW_BASE_URL=http://localhost:18081 npm run test:e2e:reel
// Sans PW_REAL_API=1, toute la suite est ignorée (le reste des specs
// e2e tourne contre MSW sur le serveur de dev).

const REAL = process.env.PW_REAL_API === '1';
const STAMP = Date.now().toString(36);
const PASSWORD = 'Motdepasse!2026';

// PNG 1×1 valide et buffers de test pour le dépôt de pièce fictive.
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const FAKE_PDF = Buffer.from('%PDF-1.4 fake', 'utf8');
const BIG_FILE = Buffer.alloc(5 * 1024 * 1024 + 1, 1);

test.skip(!REAL, 'Nécessite la pile réelle : PW_REAL_API=1 + PW_BASE_URL');

test.describe.configure({ mode: 'serial' });

async function fillRegister(
  page: Page,
  opts: { role: 'client' | 'provider'; pseudo: string; email: string; password: string },
) {
  await page.goto('/inscription');
  await page.click(`label:has-text("${opts.role === 'client' ? 'Un client' : 'Un intervenant'}")`);
  await page.getByLabel('Pseudonyme').fill(opts.pseudo);
  await page.getByLabel('E-mail').first().fill(opts.email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(opts.password);
  await page.getByLabel('Confirmer le mot de passe').fill(opts.password);
  await page.locator('input[type=checkbox]').check();
  const [resp] = await Promise.all([
    page.waitForResponse(
      (r) => r.url().includes('/auth/register') && r.request().method() === 'POST',
      { timeout: 20000 },
    ),
    page.getByRole('button', { name: /S’inscrire|S'inscrire/ }).click(),
  ]);
  return resp.json();
}

async function submitOtp(page: Page, code: string) {
  await page.locator('#otp').fill(code);
  await page.getByRole('button', { name: 'Vérifier' }).click();
}

async function watchConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

test('connexion : mauvais mot de passe → erreur API affichée', async ({ page }) => {
  const jsErrors = await watchConsoleErrors(page);
  let status = 0;
  page.on('response', (r) => {
    if (r.url().includes('/auth/login')) status = r.status();
  });
  await page.goto('/connexion');
  await page.locator('input[type=email]').first().fill(`inconnu-${STAMP}@test.dev`);
  await page.locator('#password').fill('mauvais-mot-de-passe');
  await page.getByRole('button', { name: 'Recevoir le code' }).click();
  await expect(page.getByRole('alert')).toContainText(/invalide/i);
  expect(status).toBe(401);
  expect(jsErrors).toEqual([]);
});

test('inscription client : OTP faux (attempts_left) puis OTP correct → /bienvenue', async ({
  page,
}) => {
  const jsErrors = await watchConsoleErrors(page);
  const data = await fillRegister(page, {
    role: 'client',
    pseudo: `E2E Client ${STAMP}`,
    email: `e2e-client-${STAMP}@test.dev`,
    password: PASSWORD,
  });
  const challenge = data.challenge ?? data;
  const sim = challenge?.simulated_code as string | undefined;
  expect(challenge?.challenge_id, 'challenge OTP renvoyé').toBeTruthy();
  test.skip(!sim, 'simulated_code absent de la réponse (API non-dev)');

  // OTP faux → erreur + attempts_left côté API
  let otpStatus = 0;
  let attemptsLeft: number | undefined;
  page.on('response', async (r) => {
    if (r.url().includes('/auth/otp/verify')) {
      otpStatus = r.status();
      try {
        attemptsLeft = (await r.json())?.attempts_left;
      } catch {
        attemptsLeft = undefined;
      }
    }
  });
  const wrong = sim === '000000' ? '111111' : '000000';
  await submitOtp(page, wrong);
  await expect(page.getByRole('alert')).toContainText(/incorrect/i);
  expect(otpStatus).toBe(401);
  expect(attemptsLeft).toBeGreaterThan(0);

  // OTP correct → accueil de bienvenue
  await page.locator('#otp').fill('');
  await submitOtp(page, sim!);
  await page.waitForURL('**/bienvenue');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  // 3 diapositives puis CTA
  await page.getByRole('button', { name: 'Suivant' }).click();
  await page.getByRole('button', { name: 'Suivant' }).click();
  await page.getByRole('button', { name: /Publier ma première demande/ }).click();
  await page.waitForURL('**/missions/nouvelle');
  expect(jsErrors).toEqual([]);
});

test('inscription intervenant : dossier en attente + dépôt pièce fictive', async ({ page }) => {
  const jsErrors = await watchConsoleErrors(page);
  const data = await fillRegister(page, {
    role: 'provider',
    pseudo: `E2E Provider ${STAMP}`,
    email: `e2e-provider-${STAMP}@test.dev`,
    password: PASSWORD,
  });
  const challenge = data.challenge ?? data;
  const sim = challenge?.simulated_code as string | undefined;
  test.skip(!sim, 'simulated_code absent de la réponse (API non-dev)');
  await submitOtp(page, sim!);
  await page.waitForURL('**/intervenant');
  await expect(page.getByText(/aucun profil intervenant|Déclarer un profil/i)).toBeVisible();

  // --- Cas invalides : messages clairs, aucun envoi ---
  const fileInput = page.locator('input[type=file]');
  let profilePosts = 0;
  page.on('request', (r) => {
    if (r.url().includes('/providers/me/profile') && r.method() === 'POST') profilePosts++;
  });

  await fileInput.setInputFiles({ name: 'doc.pdf', mimeType: 'application/pdf', buffer: FAKE_PDF });
  await expect(page.getByText(/Format accepté : JPEG, PNG ou WebP/i)).toBeVisible();

  await fileInput.setInputFiles({ name: 'gros.png', mimeType: 'image/png', buffer: BIG_FILE });
  await expect(page.getByText(/Image trop lourde/i)).toBeVisible();
  expect(profilePosts).toBe(0);

  // --- Cas valide : PNG → envoi → statut en attente + étapes ---
  let postStatus = 0;
  page.on('response', (r) => {
    if (r.url().includes('/providers/me/profile') && r.request().method() === 'POST')
      postStatus = r.status();
  });
  await fileInput.setInputFiles({ name: 'piece.png', mimeType: 'image/png', buffer: TINY_PNG });
  await page.getByRole('button', { name: /Soumettre pour validation/ }).click();
  await expect(page.getByText(/attente de validation/i)).toBeVisible({ timeout: 15000 });
  expect(postStatus).toBeGreaterThanOrEqual(200);
  expect(postStatus).toBeLessThan(300);
  // Étapes visuelles du dossier
  await expect(page.getByText('Reçu')).toBeVisible();
  await expect(page.getByText('En cours de vérification')).toBeVisible();
  await expect(page.getByText('Validé')).toBeVisible();
  expect(jsErrors).toEqual([]);
});

test('aucun débordement horizontal sur les pages publiques', async ({ page }) => {
  for (const path of ['/', '/connexion', '/inscription', '/confidentialite']) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `${path} déborde horizontalement`).toBeLessThanOrEqual(1);
  }
});
