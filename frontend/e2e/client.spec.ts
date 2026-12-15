import { test, expect } from '@playwright/test';

// Parcours 1 : connexion client → accueil missions → ouverture d'une mission.
// Parcours 2 : message contenant un contact → avertissement de masquage.
// Les deux tournent contre MSW (VITE_USE_MSW=true dans .env de dev).

test.describe('Parcours client', () => {
  test('connexion OTP puis accueil « Mes missions »', async ({ page }) => {
    await page.goto('/connexion');
    await page.getByLabel('E-mail').fill('client@demo.test');
    await page.getByLabel('Mot de passe').fill('Demo#2026');
    await page.getByRole('button', { name: 'Recevoir le code' }).click();

    // OTP simulé
    await page.getByLabel(/code à 6 chiffres/i).fill('000000');
    await page.getByRole('button', { name: 'Vérifier' }).click();

    await page.waitForURL('**/missions');
    await expect(page.getByRole('heading', { name: 'Mes missions' })).toBeVisible();
    await expect(page.getByText('Courses pharmacie', { exact: true })).toBeVisible();
  });

  test('message avec coordonnées → masqué par le serveur', async ({ page }) => {
    await page.goto('/connexion');
    await page.getByLabel('E-mail').fill('client@demo.test');
    await page.getByLabel('Mot de passe').fill('Demo#2026');
    await page.getByRole('button', { name: 'Recevoir le code' }).click();
    await page.getByLabel(/code à 6 chiffres/i).fill('000000');
    await page.getByRole('button', { name: 'Vérifier' }).click();
    await page.waitForURL('**/missions');

    // Ouvrir la mission en cours
    await page.getByText('Courses pharmacie', { exact: true }).click();
    await expect(page.getByRole('heading', { name: /courses pharmacie/i })).toBeVisible();

    // Politique affichée avant le premier message
    await expect(page.getByText(/coordonnées.*interdites/i)).toBeVisible();

    // Règle « aucun contact échangé » : acceptation obligatoire avant le 1er message
    await page.getByText(/J'ai lu et j'accepte la règle/i).click();
    await page.getByLabel('Votre message').fill('Mon numéro : +228 90 12 34 56');
    await page.getByRole('button', { name: 'Envoyer' }).click();

    // L'avertissement de masquage apparaît, le numéro non
    await expect(page.getByText(/coordonnées ne sont pas autorisées/i).first()).toBeVisible();
    await expect(page.getByText(/90 12 34 56/)).toHaveCount(0);
  });

  test('garde de route : /gestion inaccessible au client', async ({ page }) => {
    await page.goto('/connexion');
    await page.getByLabel('E-mail').fill('client@demo.test');
    await page.getByLabel('Mot de passe').fill('Demo#2026');
    await page.getByRole('button', { name: 'Recevoir le code' }).click();
    await page.getByLabel(/code à 6 chiffres/i).fill('000000');
    await page.getByRole('button', { name: 'Vérifier' }).click();
    await page.waitForURL('**/missions');

    await page.goto('/gestion');
    // Redirigé vers / (accueil public) ou la page missions, jamais le back-office
    await expect(page.getByRole('heading', { name: 'Gestion' })).toHaveCount(0);
  });
});
