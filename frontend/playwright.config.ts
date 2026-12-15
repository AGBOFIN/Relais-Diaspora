import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  // 1 worker : les tests partagent le serveur de dev MSW et la machine de
  // dev est lente (OneDrive) — le parallélisme fait échouer les clics
  // Playwright (élément jamais « stable » assez longtemps).
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: process.env.PW_BASE_URL ?? 'http://localhost:5173',
    trace: 'retain-on-failure',
    // Les animations CSS respectent prefers-reduced-motion : les tests
    // e2e s'exécutent sans aucune animation (déterministe).
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testIgnore: 'reel-stack.spec.ts' },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: 'reel-stack.spec.ts' },
    // Parcours contre la vraie pile Docker (pas de mock) :
    // PW_REAL_API=1 PW_BASE_URL=http://localhost:18081 npm run test:e2e:reel
    {
      name: 'reel-chromium',
      use: { ...devices['Pixel 7'] },
      testMatch: 'reel-stack.spec.ts',
    },
    {
      name: 'reel-webkit',
      use: { ...devices['iPhone 14'] },
      testMatch: 'reel-stack.spec.ts',
    },
  ],
  webServer: process.env.PW_BASE_URL
    ? undefined
    : {
        command: 'npm run dev',
        url: 'http://localhost:5173',
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
