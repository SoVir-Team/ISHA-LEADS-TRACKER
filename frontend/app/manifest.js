// Web app manifest (served as /manifest.webmanifest): how the app installs on phones and computers.
export const dynamic = 'force-static'

export default function manifest() {
  return {
    name: 'Leads by Isha',
    short_name: 'Leads by Isha',
    description: 'Field lead collection for the ISHA sales team',
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    display_override: ['standalone'],
    orientation: 'any',
    categories: ['business', 'productivity'],
    lang: 'en-IN',
    dir: 'ltr',
    background_color: '#faf7f0',
    theme_color: '#faf7f0',
    icons: [
      { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Create lead', short_name: 'New lead', url: '/leads/new/', icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }] },
      { name: 'My leads', short_name: 'My leads', url: '/leads/mine/', icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }] },
    ],
  }
}
