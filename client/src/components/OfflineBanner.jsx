import { useEffect, useState } from 'react'

// A thin bar at the bottom of the screen whenever the phone has no internet.
export default function OfflineBanner() {
  const [online, setOnline] = useState(navigator.onLine)

  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])

  if (online) return null
  return (
    <div role="status" className="fixed inset-x-0 bottom-0 z-[60] bg-amber-500 px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-center text-sm font-bold text-ink shadow-[0_-2px_8px_rgba(0,0,0,0.15)]">
      You're offline. Leads can't be saved or loaded until you're back online.
    </div>
  )
}
