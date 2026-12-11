'use client'
import { useEffect, useState } from 'react'
import Icon from './Icon'

const CHECK_EVERY_MS = 60 * 60 * 1000 // look for a new version every hour while the app is open

// Registers the service worker, and shows "New version ready" after a new deploy.
// Tapping Refresh tells the waiting worker to take over, then reloads into it.
export default function UpdatePrompt() {
  const [waiting, setWaiting] = useState(null)

  useEffect(() => {
    if (!('serviceWorker' in navigator) || process.env.NODE_ENV !== 'production') return
    let timer
    const watch = (reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting)
      reg.addEventListener('updatefound', () => {
        const next = reg.installing
        next?.addEventListener('statechange', () => {
          // "installed" while a page is already controlled = an update (not the first install)
          if (next.state === 'installed' && navigator.serviceWorker.controller) setWaiting(next)
        })
      })
      timer = setInterval(() => { if (navigator.onLine) reg.update().catch(() => {}) }, CHECK_EVERY_MS)
    }
    navigator.serviceWorker.register('/sw.js').then(watch).catch(() => {})
    return () => clearInterval(timer)
  }, [])

  if (!waiting) return null

  const refresh = () => {
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true })
    waiting.postMessage({ type: 'SKIP_WAITING' })
  }

  return (
    <div className="fixed inset-x-0 bottom-[calc(var(--tabbar-h)+var(--safe-bottom)+1.5rem)] z-[60] px-4 animate-rise lg:bottom-6 lg:left-[17rem]">
      <div className="card-raised mx-auto flex max-w-md items-center gap-3 p-3 pl-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold-soft text-gold-strong">
          <Icon name="sparkle" weight="regular" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="t-headline">New version ready</div>
          <div className="t-caption text-muted">Refresh to update the app.</div>
        </div>
        <button className="btn-plain h-10 min-h-0 px-4 text-sm" onClick={() => setWaiting(null)}>Later</button>
        <button className="btn-primary h-10 min-h-0 px-4 text-sm" onClick={refresh}>Refresh</button>
      </div>
    </div>
  )
}
