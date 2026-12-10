// Chrome/Android fires `beforeinstallprompt` once, often before React has rendered.
// We catch it here (imported first in main.jsx) and let components use it later.
let deferred = null
const listeners = new Set()
const notify = () => listeners.forEach((fn) => fn())

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault() // we show our own "Install app" button instead
  deferred = e
  notify()
})

window.addEventListener('appinstalled', () => {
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
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true

// iPhone/iPad: no install prompt exists, users must use Share → Add to Home Screen.
export const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
