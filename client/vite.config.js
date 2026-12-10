import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // Ask before switching to a new version (shows a "Refresh" toast).
      registerType: 'prompt',
      includeAssets: ['favicon-64.png', 'apple-touch-icon.png', 'isha-logo.webp', 'leads-logo.webp'],
      manifest: {
        name: 'Leads by Isha',
        short_name: 'Leads by Isha',
        description: 'Field lead collection for the ISHA sales team',
        id: '/',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        display_override: ['standalone'],
        orientation: 'any', // phones, tablets and desktops can rotate freely
        categories: ['business', 'productivity'],
        lang: 'en-IN',
        dir: 'ltr',
        background_color: '#f8f6ef', // splash screen colour (matches the logo)
        theme_color: '#003080', // status bar colour (ISHA navy)
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // Long-press the app icon (Android) or right-click it (desktop) for these.
        shortcuts: [
          { name: 'Create lead', short_name: 'New lead', url: '/leads/new', icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }] },
          { name: 'My leads', short_name: 'My leads', url: '/leads/mine', icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,webp,svg,woff2}'],
        globIgnores: ['splash/**'], // launch screens are only needed by iOS at install time
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Lead photos from Cloudinary: keep a limited number on the phone for fast lists.
            urlPattern: ({ url }) => url.hostname === 'res.cloudinary.com',
            handler: 'CacheFirst',
            options: {
              cacheName: 'lead-photos',
              expiration: { maxEntries: 150, maxAgeSeconds: 30 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // API calls (/api/...) are never cached: lead data is always live.
        ],
      },
    }),
  ],
  server: {
    // During local development, forward API calls to the Express server.
    proxy: { '/api': 'http://localhost:5000' },
  },
  preview: {
    proxy: { '/api': 'http://localhost:5000' },
  },
})
