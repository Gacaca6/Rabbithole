import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico'],
      // Everything ships in the bundle. There are no runtime network calls to cache.
      workbox: {
        // Icon and splash PNGs are deliberately excluded from the precache.
        // Between them they are close to 900kB, and none of it is needed to
        // *run* the app — the manifest icons and iOS launch images are fetched
        // by the operating system at install time, which only happens online.
        // Forcing that down a slow connection on first visit is the wrong
        // trade. They are cached on first use instead.
        globPatterns: ['**/*.{js,css,html,svg,json}'],
        runtimeCaching: [
          {
            /*
             * StaleWhileRevalidate, not CacheFirst. These filenames are not
             * content-hashed — icon-512.png is always icon-512.png — so
             * CacheFirst pinned whatever bytes were fetched first for a full
             * year, and redesigned launch art could never reach a device that
             * had already cached the old version. SWR still serves instantly
             * from cache but refetches in the background, so a change lands on
             * the next launch instead of never.
             *
             * The cache name is versioned so existing installs drop the old
             * entries outright rather than waiting for a revalidation.
             */
            urlPattern: /\/(icons|splash)\/.+\.png$/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'rh-images-v2',
              expiration: { maxEntries: 48, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
        ],
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
      },
      manifest: {
        id: '/',
        name: 'Rabbit Hole',
        short_name: 'Rabbit Hole',
        description:
          'Spin a wheel, get a topic you did not choose, research it without AI, and prove days later that it stuck.',
        lang: 'en',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#000000',
        theme_color: '#000000',
        categories: ['education', 'productivity', 'lifestyle'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-256.png', sizes: '256x256', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-384.png', sizes: '384x384', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: 'icons/icon-192-maskable.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'icons/icon-512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        /*
         * The topic bank is a few hundred kB of data that changes only when
         * topics are added, while the app code changes on every fix. Keeping
         * them in one chunk meant every code change re-downloaded the whole
         * bank. Split, an app update costs a few kB instead of forty — which
         * matters a great deal on a slow or metered connection.
         */
        manualChunks(id) {
          if (id.includes('/src/data/topics/')) return 'topics'
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: true, // needed to open the dev server on a real iPhone over LAN
    port: 5173,
  },
})
