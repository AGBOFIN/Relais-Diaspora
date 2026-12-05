import { test, expect } from '@playwright/test';

// Bonus US18 : page d'appel LiveKit (vidéo + audio).
// Sans serveur LiveKit dans l'environnement de test, on vérifie le
// parcours nominal de l'UI : accès depuis la mission, écran d'appel
// avec pseudonyme, démarrage → message d'erreur explicite (pas de crash).

test.describe('Appel vidéo', () => {
  test('accès depuis la mission puis échec propre sans serveur LiveKit', async ({ page }) => {
    await page.goto('/connexion');
    await page.getByLabel('E-mail').fill('client@demo.test');
    await page.getByLabel('Mot de passe').fill('Demo#2026');
    await page.getByRole('button', { name: 'Recevoir le code' }).click();
    await page.getByLabel(/code à 6 chiffres/i).fill('000000');
    await page.getByRole('button', { name: 'Vérifier' }).click();
    await page.waitForURL('**/missions');

    await page.getByText('Courses pharmacie', { exact: true }).click();
    await expect(page.getByRole('heading', { name: /courses pharmacie/i })).toBeVisible();

    // La carte « Appel » mène à l'écran d'appel dédié
    await page.getByRole('link', { name: /Appeler Kofi/ }).click();
    await page.waitForURL('**/appel');
    await expect(page.getByRole('heading', { name: 'Appel vidéo' })).toBeVisible();
    await expect(page.getByText(/aucun numéro affiché/i)).toBeVisible();

    // Sans LiveKit joignable : erreur affichée, pas de blocage
    await page.getByRole('button', { name: "Démarrer l'appel" }).click();
    await expect(page.getByRole('alert')).toContainText('Appel impossible', {
      timeout: 30_000,
    });
  });
});
