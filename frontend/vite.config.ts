import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // 'prompt' : nouvelle version → toast utilisateur (UpdatePrompt),
      // jamais de rechargement silencieux en pleine saisie.
      registerType: 'prompt',
      // L'enregistrement est fait manuellement via virtual:pwa-register
      // dans src/components/UpdatePrompt.tsx.
      injectRegister: false,
      manifest: {
        name: 'Relais Diaspora',
        short_name: 'Relais',
        description: 'Commandez et payez à distance des services au pays.',
        lang: 'fr',
        theme_color: '#0f172a',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/pwa-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        // Mode prompt : le SW attend le clic utilisateur ; le listener
        // SKIP_WAITING vit dans public/pwa-skip-waiting.js.
        importScripts: ['/pwa-skip-waiting.js'],
        runtimeCaching: [
          // --- JAMAIS de cache : authentification, OTP, paiements,
          // messages, preuves, code de remise, appel, avis, uploads.
          // (Workbox n'intercepte que les GET ; ces règles couvrent
          // aussi les GET sensibles comme delivery-code et proofs.)
          {
            urlPattern: /\/api\/v1\/(auth|payments|push|webhooks)(\/|$)/,
            handler: 'NetworkOnly',
          },
          {
            urlPattern: /\/api\/v1\/missions\/[^/]+\/(messages|proofs|steps|delivery-code|call-token|review)(\/|$|\?)/,
            handler: 'NetworkOnly',
          },
          // --- GET métier : NetworkFirst avec repli cache (3 s).
          // missions (liste + détail), requests, offers.
          {
            urlPattern: /\/api\/v1\/(missions|requests)(\/|$|\?)/,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-get-v1',
              networkTimeoutSeconds: 3,
              expiration: { maxEntries: 50, maxAgeSeconds: 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  server: {
    host: true,
    port: 5173,
    proxy: {
      // /api/* → backend Laravel. Cible : WAF local par défaut
      // (API_PROXY_TARGET), surchargeable sans toucher au code.
      '/api': {
        target: process.env.API_PROXY_TARGET ?? 'http://localhost:18080',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}', 'src/**/*.test.{ts,tsx}'],
    setupFiles: ['./tests/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**'],
    },
  },
})
