// Reminder notifications. Loaded into the service worker (see scripts/build-sw.mjs).
self.addEventListener('push', (event) => {
  const data = event.data?.json() ?? {}
  event.waitUntil(
    self.registration.showNotification(data.title || 'Isha · Reminder', {
      body: data.body,
      icon: '/pwa-192x192.png',
      tag: data.tag,
      renotify: Boolean(data.tag),
      vibrate: [200, 100, 200],
      requireInteraction: true,
      data: { url: data.url || '/reminders/' },
    }),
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
