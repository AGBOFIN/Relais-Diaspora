import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['logo-relais-diaspora.png', 'icons/icon-192.png', 'icons/icon-512.png'],
      manifest: {
        name: 'Relais Diaspora',
        short_name: 'Relais',
        description:
          'Commandez, suivez et payez à distance des courses et services au pays, sans jamais échanger de contacts.',
        lang: 'fr',
        start_url: '/',
        display: 'standalone',
        background_color: '#FAF8F2',
        theme_color: '#0B5D4B',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Navigation : page hors connexion si le réseau échoue.
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        // Événements Web Push (push / notificationclick) dans le SW.
        importScripts: ['push-sw.js'],
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        runtimeCaching: [
          {
            // Les réponses API ne sont jamais mises en cache HTTP :
            // la persistance hors ligne passe par IndexedDB (idb).
            urlPattern: ({ url }) => url.pathname.startsWith('/api/'),
            handler: 'NetworkOnly',
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:8080', changeOrigin: true },
      '/app': { target: 'http://localhost:8080', ws: true, changeOrigin: true },
    },
  },
  build: { sourcemap: true },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    exclude: ['e2e/**', 'node_modules/**', 'dist/**'],
    css: false,
  },
});
