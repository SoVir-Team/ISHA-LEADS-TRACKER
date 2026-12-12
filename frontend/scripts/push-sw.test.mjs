import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

// Runs public/push-sw.js against a pretend service worker.
function worker(openUrl, { swipedAway = false, waits = [] } = {}) {
  const handlers = {}
  const log = []
  const client = openUrl && { url: openUrl, focus: async () => log.push('focus'), navigate: async (u) => log.push(`navigate ${u}`) }
  const self = {
    location: { origin: 'https://app.test' },
    addEventListener: (type, fn) => { handlers[type] = fn },
    registration: {
      showNotification: async (title, options) => log.push({ title, ...options }),
      getNotifications: async ({ tag }) => (swipedAway ? [] : log.filter((n) => n.tag === tag)),
    },
    clients: { matchAll: async () => (client ? [client] : []), openWindow: async (u) => log.push(`open ${u}`) },
  }
  vm.runInNewContext(readFileSync(new URL('../public/push-sw.js', import.meta.url), 'utf8'), { self, URL, setTimeout: (done, ms) => { waits.push(ms); done() } })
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

const due = { data: { json: () => ({ title: 'Isha · Reminder', body: 'Call back', tag: 'r1' }) } }

test('a reminder rings twice, 5 seconds apart, as one notification', async () => {
  const waits = []
  const shown = await worker(undefined, { waits })('push', due)
  assert.deepEqual(waits, [5000])
  assert.equal(shown.length, 2)
  // Same tag replaces the first one; renotify makes the phone sound and vibrate again.
  assert.ok(shown.every((n) => n.tag === 'r1' && n.renotify === true))
})

test('it does not ring again once the first was tapped or swiped away', async () => {
  const shown = await worker(undefined, { swipedAway: true })('push', due)
  assert.equal(shown.length, 1)
})
