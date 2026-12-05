import { test, expect, type Page } from '@playwright/test';

// Parcours complet (CDC § tests) : mission en cours → étape « En route » →
// code de remise → versement OTP → réception OTP → avis client.
// La mission seedée « Courses pharmacie » (client Afi / intervenant Kofi,
// paiement déjà séquestré, code RD-4821) permet de rejouer tout le cycle
// sans recréer de demande.
//
// ATTENTION : la session est en mémoire (branche sans persistance) — tout
// rechargement de page déconnecte. On navigue donc uniquement en SPA
// (clics sur les liens de navigation), jamais avec page.goto() une fois
// connecté. Les comptes sont basculés via logout/login dans la même page :
// la base MSW est partagée par onglet/contexte.

// spa=true : on est déjà dans l'app (ex. accueil après logout) — on
// navigue en SPA pour NE PAS recharger la page : un rechargement
// réinitialiserait la base MSW et perdrait l'état de la mission.
async function login(page: Page, email: string, spa = false) {
  if (spa) {
    await page.getByRole('link', { name: 'Se connecter' }).click();
    await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();
  } else {
    await page.goto('/connexion');
  }
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Mot de passe').fill('Demo#2026');
  await page.getByRole('button', { name: 'Recevoir le code' }).click();
  await page.getByLabel(/code à 6 chiffres/i).fill('000000');
  await page.getByRole('button', { name: 'Vérifier' }).click();
  await page.waitForURL(/\/(missions|demandes)/);
}

async function logout(page: Page) {
  await page.getByRole('link', { name: 'Profil' }).click();
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await page.getByRole('button', { name: 'Déconnexion', exact: true }).click();
  // Le logout ramène à l'accueil public.
  await page.waitForURL((url) => url.pathname === '/');
}

async function openMission(page: Page, isProvider: boolean) {
  if (isProvider) {
    // L'intervenant arrive sur /demandes : on passe par la nav (SPA).
    await page.getByRole('link', { name: 'Mes missions' }).click();
  }
  await expect(page.getByRole('heading', { name: 'Mes missions' })).toBeVisible();
  // Deux missions « Courses pharmacie… » existent : on prend celle en cours.
  await page.getByText('Courses pharmacie', { exact: true }).click();
  await expect(page.getByRole('heading', { name: /courses pharmacie/i })).toBeVisible();
}

test.describe('Parcours complet d\'une mission', () => {
  test('livraison → paiement séquestré → versement → réception → avis', async ({
    page,
  }) => {
    // 1. L'intervenant déclare l'étape « En route »
    await login(page, 'livreur@demo.test');
    await openMission(page, true);
    await page.getByLabel('Étape', { exact: true }).selectOption('on_the_way');
    await page.getByRole('button', { name: "Déclarer l'étape" }).click();
    await expect(page.getByText('Code de remise')).toBeVisible();

    // 2. Le client voit le code et confirme le versement (OTP)
    await logout(page);
    await login(page, 'client@demo.test', true);
    await openMission(page, false);
    await expect(page.getByText('RD-4821')).toBeVisible();
    await page.getByLabel('Code OTP de confirmation').fill('000000');
    await page.getByRole('button', { name: /Confirmer le versement/ }).click();
    await expect(page.getByText(/attente/i).first()).toBeVisible();

    // 3. L'intervenant valide le code de remise puis confirme la réception
    await logout(page);
    await login(page, 'livreur@demo.test', true);
    await openMission(page, true);
    await page.getByLabel('Code remis par le client').fill('RD-4821');
    await page.getByRole('button', { name: 'Valider' }).click();
    await page.getByLabel('Code OTP de réception du versement').fill('000000');
    await page.getByRole('button', { name: /Confirmer la réception/ }).click();

    // 4. Le client laisse un avis, visible dans la mission
    await logout(page);
    await login(page, 'client@demo.test', true);
    await openMission(page, false);
    await expect(
      page.getByRole('heading', { name: 'Votre avis', exact: true }),
    ).toBeVisible();
    await page.getByLabel('Note', { exact: true }).selectOption('5');
    await page.getByLabel('Commentaire (facultatif)').fill('Service rapide et soigné.');
    await page.getByRole('button', { name: "Envoyer l'avis" }).click();

    await expect(page.getByRole('heading', { name: 'Avis', exact: true })).toBeVisible();
    await expect(page.getByText('Service rapide et soigné.')).toBeVisible();
    await expect(page.getByLabel('Note : 5 sur 5')).toBeVisible();
  });
});
