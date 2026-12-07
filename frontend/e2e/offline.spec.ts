import { expect, test } from '@playwright/test'

// PWA hors connexion : le service worker doit servir le shell
// précaché et l'indicateur « hors connexion » doit être visible.
// Nécessite que le build de production soit servi (baseURL = nginx).

test.describe('mode hors connexion', () => {
  test('le shell précaché charge hors ligne + indicateur visible', async ({
    page,
    context,
  }) => {
    // 1) Chargement en ligne : enregistre le service worker.
    await page.goto('/')
    await page.waitForLoadState('networkidle')
    await page.evaluate(async () => {
      if ('serviceWorker' in navigator) await navigator.serviceWorker.ready
    })

    // 2) Coupure réseau + rechargement : le shell précaché doit tenir.
    await context.setOffline(true)
    await page.reload()

    // Contenu de l'app (page /auth, publique) + bandeau « hors connexion ».
    await expect(
      page.getByRole('heading', { name: 'Connexion' }),
    ).toBeVisible()
    await expect(page.getByRole('status')).toContainText(/hors connexion/i)

    await context.setOffline(false)
  })

  test('la page /offline dédiée est accessible', async ({ page }) => {
    await page.goto('/offline')
    await expect(
      page.getByRole('heading', { name: /hors connexion/i }),
    ).toBeVisible()
  })
})
