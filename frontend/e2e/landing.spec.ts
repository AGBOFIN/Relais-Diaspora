import { test, expect } from '@playwright/test';

// La landing est publique : pas de session nécessaire.
const DEVICES = [
  { name: 'iPhone SE', width: 375, height: 667, isMobile: true },
  { name: 'iPhone 14', width: 390, height: 844, isMobile: true },
  { name: 'Pixel 7', width: 412, height: 915, isMobile: true },
];

for (const d of DEVICES) {
  test(`landing ${d.name} : chargement, routes et aucun débordement`, async ({ browser }) => {
    const ctx = await browser.newContext({
      viewport: { width: d.width, height: d.height },
      isMobile: d.isMobile,
      hasTouch: d.isMobile,
      reducedMotion: 'reduce',
    });
    const page = await ctx.newPage();
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // Boutons vers les routes existantes
    await page.getByRole('link', { name: 'Créer un compte' }).first().click();
    await expect(page).toHaveURL(/\/inscription/);
    await page.goto('/');
    await page.getByRole('link', { name: 'Se connecter' }).first().click();
    await expect(page).toHaveURL(/\/connexion/);

    // Aucun débordement horizontal sur la landing
    await page.goto('/');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    await ctx.close();
  });
}

test('menu mobile accessible au clavier', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const btn = page.getByRole('button', { name: /ouvrir le menu/i });
  await btn.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('navigation', { name: 'Menu mobile' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('navigation', { name: 'Menu mobile' })).toBeHidden();
});
