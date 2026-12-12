// Reminder notifications. Loaded into the service worker (see scripts/build-sw.mjs).
// Isha's signature: every reminder rings twice, this far apart, so staff know it by ear.
const SECOND_RING_MS = 5000

self.addEventListener('push', (event) => {
  const data = event.data?.json() ?? {}
  const tag = data.tag || 'isha-reminder'
  const ring = () =>
    self.registration.showNotification(data.title || 'Isha · Reminder', {
      body: data.body,
      icon: '/pwa-192x192.png',
      tag,
      renotify: true, // the second ring replaces the first and still sounds
      vibrate: [200, 100, 200],
      requireInteraction: true,
      data: { url: data.url || '/reminders/' },
    })
  event.waitUntil(
    (async () => {
      await ring()
      await new Promise((done) => setTimeout(done, SECOND_RING_MS))
      // Already tapped or swiped away: leave it be.
      const stillThere = await self.registration.getNotifications({ tag })
      if (stillThere.length) await ring()
    })(),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || '/reminders/', self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(async ([open]) => {
      if (!open) return self.clients.openWindow(url)
      await open.focus()
      // Don't pull someone away from a half-filled lead form.
      if (!/\/leads\/new|\/edit/.test(new URL(open.url).pathname)) await open.navigate(url)
    }),
  )
})
