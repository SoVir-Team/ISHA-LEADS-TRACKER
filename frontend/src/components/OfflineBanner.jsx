'use client'
import { useEffect, useState } from 'react'
import Icon from './Icon'

// A small pill at the top while the phone has no internet.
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
    <div role="status" className="pointer-events-none fixed inset-x-0 top-[calc(var(--safe-top)+3.5rem)] z-[60] flex justify-center px-4 animate-rise">
      <div className="flex items-center gap-2 rounded-full bg-fg px-4 py-2 text-sm font-semibold text-bg shadow-[var(--shadow-lg)]">
        <Icon name="wifiOff" className="h-4 w-4" /> You're offline. Leads can't be saved right now.
      </div>
    </div>
  )
}
