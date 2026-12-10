import { useRegisterSW } from 'virtual:pwa-register/react'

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
    <div className="fixed inset-x-0 bottom-0 z-[60] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="card mx-auto flex max-w-md items-center gap-3 p-4 shadow-lg">
        <div className="min-w-0 flex-1">
          <div className="font-bold">New version available</div>
          <div className="text-sm text-slate-500">Refresh to get the latest updates.</div>
        </div>
        <button className="btn-outline px-3 py-2 text-sm" onClick={() => setNeedRefresh(false)}>Later</button>
        <button className="btn-primary px-4 py-2 text-sm" onClick={() => updateServiceWorker(true)}>Refresh</button>
      </div>
    </div>
  )
}
