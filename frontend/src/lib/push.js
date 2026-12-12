// Signing this phone up for reminder notifications.
// Possible states: 'on' | 'default' (not asked) | 'denied' | 'install' (iPhone: add to Home Screen
// first) | 'unsupported' | 'off' (the server has no push key) | 'error'.
import { api } from './api'
import { keyBytes } from './pushKey'

export function pushState() {
  if (typeof window === 'undefined') return 'unsupported'
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) {
    return Notification.permission === 'granted' ? 'on' : Notification.permission
  }
  return /iPhone|iPad|iPod/.test(navigator.userAgent) ? 'install' : 'unsupported'
}

async function subscribe() {
  // No service worker in `next dev`; `ready` would then wait forever.
  if (!(await navigator.serviceWorker.getRegistration())) return 'unsupported'
  const { key } = await api('/push/key')
  if (!key) return 'off'
  const registration = await navigator.serviceWorker.ready
  const wanted = keyBytes(key)
  let subscription = await registration.pushManager.getSubscription()
  // A subscription made with an older server key would never receive anything.
  const used = subscription && new Uint8Array(subscription.options.applicationServerKey)
  if (used && (used.length !== wanted.length || used.some((b, i) => b !== wanted[i]))) {
    await subscription.unsubscribe()
    subscription = null
  }
  subscription ||= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: wanted })
  await api('/push/subscribe', { method: 'POST', body: subscription.toJSON() })
  return 'on'
}

// Call straight from a tap: the permission question is only allowed then.
export async function enablePush() {
  let state = pushState()
  if (state !== 'on' && state !== 'default') return state
  try {
    if (state === 'default') {
      const answer = await Notification.requestPermission()
      if (answer !== 'granted') return answer
    }
    return await subscribe()
  } catch {
    return 'error'
  }
}

// On app start and after signing in: if this phone already allows notifications, tell the server who
// is using it. Never asks anything.
export async function syncPush() {
  if (pushState() === 'on') await subscribe().catch(() => {})
}

// Signing out: this phone must stop receiving this person's reminders.
export async function disablePush() {
  try {
    const registration = await navigator.serviceWorker?.getRegistration()
    const subscription = await registration?.pushManager?.getSubscription()
    if (!subscription) return
    const { endpoint } = subscription
    await subscription.unsubscribe()
    await api('/push/unsubscribe', { method: 'POST', body: { endpoint } })
  } catch { /* offline or signed out: the server drops the address when a send to it fails */ }
}
