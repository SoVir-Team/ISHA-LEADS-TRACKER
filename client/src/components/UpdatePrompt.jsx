import { useRegisterSW } from 'virtual:pwa-register/react'
import Icon from './Icon'

const CHECK_EVERY_MS = 60 * 60 * 1000 // look for a new version every hour while the app is open

// Shows "New version available" after a new deploy, and reloads into it on tap.
export default function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(swUrl, registration) {
      if (!registration) return
      setInterval(() => {
        if (navigator.onLine) registration.update().catch(() => {})
      }, CHECK_EVERY_MS)
    },
  })

  if (!needRefresh) return null
  return (
    <div className="fixed inset-x-0 bottom-[calc(var(--tabbar-h)+var(--safe-bottom)+1.25rem)] z-[60] px-4 animate-rise lg:bottom-6 lg:left-72">
      <div className="card-raised mx-auto flex max-w-md items-center gap-3 p-3 pl-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent"><Icon name="sparkle" /></span>
        <div className="min-w-0 flex-1">
          <div className="t-headline">New version ready</div>
          <div className="t-caption text-muted">Refresh to update the app.</div>
        </div>
        <button className="btn-plain h-10 min-h-0 px-3 text-sm" onClick={() => setNeedRefresh(false)}>Later</button>
        <button className="btn-primary h-10 min-h-0 px-4 text-sm" onClick={() => updateServiceWorker(true)}>Refresh</button>
      </div>
    </div>
  )
}
