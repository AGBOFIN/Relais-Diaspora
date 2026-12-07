import { expect, test } from '@playwright/test'

// Comptes de démo seedés dans le backend (Mot de passe : Demo#2026,
// OTP simulé : 000000 — affiché en badge « démo » sur /auth).

test('redirection vers /auth puis connexion OTP', async ({ page }) => {
  await page.goto('/')
  // Non authentifié → /auth
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible()

  await page.getByLabel('E-mail').fill('client@demo.test')
  await page.getByLabel('Mot de passe').fill('Demo#2026')
  await page.getByRole('button', { name: 'Recevoir le code' }).click()

  // Étape OTP
  await expect(page.getByRole('heading', { name: 'Vérifiez votre identité' })).toBeVisible()
  await page.getByLabel('Code à 6 chiffres').fill('000000')
  await page.getByRole('button', { name: 'Valider' }).click()

  // Accueil authentifié
  await expect(page.getByRole('heading', { name: /Bonjour/ })).toBeVisible()
})

test('navigation demandes → détail', async ({ page }) => {
  await page.goto('/auth')
  await page.getByLabel('E-mail').fill('client@demo.test')
  await page.getByLabel('Mot de passe').fill('Demo#2026')
  await page.getByRole('button', { name: 'Recevoir le code' }).click()
  await page.getByLabel('Code à 6 chiffres').fill('000000')
  await page.getByRole('button', { name: 'Valider' }).click()

  await page.getByRole('link', { name: 'Demandes' }).click()
  await expect(page.getByRole('heading', { name: 'Mes demandes' })).toBeVisible()
})
