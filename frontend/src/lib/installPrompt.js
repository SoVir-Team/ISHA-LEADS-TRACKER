import { detectInstallContext } from './installContext'

// Chrome/Edge/Samsung Internet fire `beforeinstallprompt` once, often before React has rendered.
// We catch it here (imported first in main.jsx) and let components use it later.
let deferred = null
const listeners = new Set()
const notify = () => listeners.forEach((fn) => fn())

const inBrowser = typeof window !== 'undefined'

if (inBrowser) window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault() // we show our own "Install app" button instead
  deferred = e
  notify()
})

if (inBrowser) window.addEventListener('appinstalled', () => {
  deferred = null
  notify()
})

export const canInstall = () => Boolean(deferred)

export async function promptInstall() {
  if (!deferred) return false
  deferred.prompt()
  const { outcome } = await deferred.userChoice
  deferred = null
  notify()
  return outcome === 'accepted'
}

export function onInstallChange(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

// Already running as an installed app?
export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  window.matchMedia('(display-mode: fullscreen)').matches ||
  window.navigator.standalone === true

// Wait up to `ms` for Chrome/Edge to offer the install prompt (it can arrive a moment after load).
export function waitForPrompt(ms = 2500) {
  if (deferred) return Promise.resolve(true)
  return new Promise((resolve) => {
    const done = (ok) => { clearTimeout(t); listeners.delete(check); resolve(ok) }
    const check = () => { if (deferred) done(true) }
    const t = setTimeout(() => done(false), ms)
    listeners.add(check)
  })
}

// Web Install API (newer Chrome/Edge): installs this site in one tap.
export const nativeInstall = () => navigator.install()

// manual: ignore one-tap options and return the device's step-by-step context (for the guide).
export function getInstallContext({ manual = false } = {}) {
  return detectInstallContext({
    ua: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints || 0,
    standalone: isStandalone(),
    hasPrompt: !manual && Boolean(deferred),
    hasNativeInstall: !manual && typeof navigator.install === 'function',
  })
}
