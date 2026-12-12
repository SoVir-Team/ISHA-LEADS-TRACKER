// Builds the service worker (out/sw.js) after `next build`, so the installed app opens offline.
// Workbox precaches the exported pages and assets; lead data (/api) is never cached.
import { generateSW } from 'workbox-build'

const { count, size, warnings } = await generateSW({
  globDirectory: 'out',
  globPatterns: ['**/*.{html,js,css,png,webp,svg,woff2,webmanifest,txt}'],
  globIgnores: ['splash/**', '**/*.txt'], // launch screens are only needed by iOS at install time
  swDest: 'out/sw.js',
  // The page asks before switching to a new version ("New version ready"), then sends SKIP_WAITING.
  skipWaiting: false,
  clientsClaim: true,
  cleanupOutdatedCaches: true,
  importScripts: ['/push-sw.js'], // shows reminder notifications
  maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
  // Static export: /lead/?id=… is one page whatever the id, so ignore query strings when matching.
  ignoreURLParametersMatching: [/.*/],
  directoryIndex: 'index.html',
  navigateFallback: '/index.html',
  navigateFallbackDenylist: [/^\/api\//],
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
  ],
})
warnings.forEach((w) => console.warn(w))
console.log(`Service worker: precached ${count} files (${(size / 1024).toFixed(0)} KB)`)
