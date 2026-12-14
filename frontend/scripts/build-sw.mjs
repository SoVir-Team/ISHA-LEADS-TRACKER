// Builds the service worker (out/sw.js) after `next build`, so the installed app opens offline.
// Workbox precaches the exported pages and assets; lead data (/api) is never cached.
import { readdirSync, readFileSync } from 'node:fs'
import { generateSW } from 'workbox-build'

// The Excel and PDF libraries (and what jsPDF can pull in) are only needed on Export, which needs
// a connection anyway, so phones don't download them for the offline copy.
const EXPORT_ONLY = /sharedStrings|jsPDF|html2canvas|canvg|DOMPurify/
// Our own screens mention them too, so anything a page loads is always kept.
const pages = readdirSync('out', { recursive: true })
  .filter((f) => String(f).endsWith('.html'))
  .map((f) => readFileSync(`out/${f}`, 'utf8'))
  .join('')
const exportOnly = (url) => url.endsWith('.js') && !pages.includes(url) && EXPORT_ONLY.test(readFileSync(`out/${url}`, 'utf8'))
const skipExportLibraries = (entries) => ({ manifest: entries.filter((e) => !exportOnly(e.url)), warnings: [] })

const { count, size, warnings } = await generateSW({
  globDirectory: 'out',
  manifestTransforms: [skipExportLibraries],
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
