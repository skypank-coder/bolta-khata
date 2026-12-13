import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Bolta Khata · बोलता खाता',
        short_name: 'Bolta Khata',
        description: 'SHG meeting ledger you run by voice',
        lang: 'hi',
        theme_color: '#9E1B1F',
        background_color: '#6E1013',
        display: 'standalone',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        // Face and voice models are big and only for people who switch those features on:
        // never pre-downloaded, cached on first use so they then work offline.
        globIgnores: ['**/face-api*.js', '**/transformers*.js', '**/ort*.js', '**/*.wasm'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        runtimeCaching: [
          { urlPattern: ({ url }) => url.pathname.startsWith('/models/') || /\/assets\/(face-api|transformers|ort)/.test(url.pathname),
            handler: 'CacheFirst', options: { cacheName: 'bk-models', expiration: { maxEntries: 40 } } },
        ],
      },
    }),
  ],
  // In development the API runs separately (npm run dev:api on 8787); in Docker one server does both.
  server: { port: 3000, proxy: { '/api': 'http://localhost:8787' } },
  test: { environment: 'node' },
});
