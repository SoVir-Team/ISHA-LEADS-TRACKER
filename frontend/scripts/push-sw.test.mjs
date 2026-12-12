import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

// Runs public/push-sw.js against a pretend service worker.
function worker(openUrl) {
  const handlers = {}
  const log = []
  const client = openUrl && { url: openUrl, focus: async () => log.push('focus'), navigate: async (u) => log.push(`navigate ${u}`) }
  const self = {
    location: { origin: 'https://app.test' },
    addEventListener: (type, fn) => { handlers[type] = fn },
    registration: { showNotification: async (title, options) => log.push({ title, ...options }) },
    clients: { matchAll: async () => (client ? [client] : []), openWindow: async (u) => log.push(`open ${u}`) },
  }
  vm.runInNewContext(readFileSync(new URL('../public/push-sw.js', import.meta.url), 'utf8'), { self, URL })
  const fire = async (type, event) => {
    let done
    handlers[type]({ ...event, waitUntil: (p) => { done = p } })
    await done
    return log
  }
  return fire
}
const tap = (url) => ({ notification: { data: { url }, close() {} } })

test('a push shows a notification that carries where to go', async () => {
  const data = { title: 'Isha · Reminder', body: 'Suresh: Call back', url: '/lead/?id=1', tag: 'r1' }
  const [shown] = await worker()('push', { data: { json: () => data } })
  assert.equal(shown.title, 'Isha · Reminder')
  assert.equal(shown.body, 'Suresh: Call back')
  assert.equal(shown.data.url, '/lead/?id=1')
})

test('tapping it opens the app, or moves the open app there', async () => {
  assert.deepEqual(await worker()('notificationclick', tap('/reminders/')), ['open https://app.test/reminders/'])
  assert.deepEqual(await worker('https://app.test/')('notificationclick', tap('/lead/?id=1')), ['focus', 'navigate https://app.test/lead/?id=1'])
})

test('tapping it does not pull someone away from a half-filled form', async () => {
  assert.deepEqual(await worker('https://app.test/leads/new/')('notificationclick', tap('/reminders/')), ['focus'])
})
