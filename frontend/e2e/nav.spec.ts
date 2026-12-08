import { test, expect, type Page } from '@playwright/test';

// Barre de navigation : affichage par rôle, état actif (aria-current),
// action centrale client, présentation sidebar sur desktop, clavier.
// Tourne contre MSW (VITE_USE_MSW=true dans .env de dev).

async function login(page: Page, email: string) {
  await page.goto('/connexion');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Mot de passe').fill('Demo#2026');
  await page.getByRole('button', { name: 'Recevoir le code' }).click();
  await page.getByLabel(/code à 6 chiffres/i).fill('000000');
  await page.getByRole('button', { name: 'Vérifier' }).click();
}

test.describe('Navigation — client', () => {
  test('barre mobile : 4 entrées + action centrale, aria-current suit la route', async ({
    page,
  }) => {
    await login(page, 'client@demo.test');
    await page.waitForURL('**/missions');

    const nav = page.getByRole('navigation', { name: 'Navigation principale' });
    await expect(nav).toBeVisible();
    // Entrées visibles : Missions, Demande (action centrale), Alertes, Profil.
    await expect(nav.getByRole('link', { name: 'Missions' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Demande', exact: true })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Alertes' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Profil' })).toBeVisible();

    // État actif sur /missions.
    await expect(nav.getByRole('link', { name: 'Missions' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    // La pilule active est un élément purement décoratif.
    await expect(nav.locator('span[aria-hidden="true"].bg-vert\\/10')).toHaveCount(1);

    // Navigation vers l'action centrale.
    await nav.getByRole('link', { name: 'Demande', exact: true }).click();
    await page.waitForURL('**/missions/nouvelle');
    await expect(nav.getByRole('link', { name: 'Demande', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(nav.getByRole('link', { name: 'Missions' })).not.toHaveAttribute(
      'aria-current',
    );
  });

  test('clavier : Tab atteint la nav et les liens sont focalisables', async ({ page }) => {
    await login(page, 'client@demo.test');
    await page.waitForURL('**/missions');

    const nav = page.getByRole('navigation', { name: 'Navigation principale' });
    // Tab depuis le contenu : le lien d'évitement puis les onglets.
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Aller au contenu' })).toBeFocused();

    // Entrer dans la nav au clavier.
    const missions = nav.getByRole('link', { name: 'Missions' });
    await missions.focus();
    await expect(missions).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/missions$/);
  });
});

test.describe('Navigation — intervenant', () => {
  test('aucune action client : pas de FAB « Demande »', async ({ page }) => {
    await login(page, 'livreur@demo.test');
    await page.waitForURL('**/demandes');

    const nav = page.getByRole('navigation', { name: 'Navigation principale' });
    await expect(nav.getByRole('link', { name: 'Demandes' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Mes missions' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Alertes' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Profil' })).toBeVisible();
    // Le rôle provider ne voit jamais l'action « nouvelle demande » client.
    await expect(nav.getByRole('link', { name: 'Demande', exact: true })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Missions', exact: true })).toHaveCount(0);
  });
});

test.describe('Navigation — desktop', () => {
  test('≥ 768 px : sidebar visible, barre du bas masquée', async ({ page }) => {
    // Le projet « desktop » (1280 px) applique la sidebar.
    test.skip(page.viewportSize()!.width < 768, 'vue mobile : pas de sidebar');
    await login(page, 'client@demo.test');
    await page.waitForURL('**/missions');

    const sidebar = page.locator('aside');
    await expect(sidebar).toBeVisible();
    await expect(sidebar.getByRole('link', { name: 'Missions' })).toBeVisible();
    // La barre flottante du bas est masquée en desktop.
    const bottomNav = page
      .getByRole('navigation', { name: 'Navigation principale' })
      .locator('visible=true');
    await expect(bottomNav).toHaveCount(0);
  });
});
