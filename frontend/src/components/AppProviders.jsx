'use client'
import '@/lib/installPrompt' // must load early to catch the browser's install prompt
import { Suspense, useEffect, useState } from 'react'
import { AuthProvider } from '@/context/AuthContext'
import AppShell from './AppShell'
import LaunchScreen from './LaunchScreen'
import OfflineBanner from './OfflineBanner'
import UpdatePrompt from './UpdatePrompt'
import Toasts from './Toasts'

// Everything below needs the browser (saved login, online status, service worker), so the
// pre-built HTML shows the launch screen and the app takes over once it starts in the browser.
export default function AppProviders({ children }) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  if (!mounted) return <LaunchScreen />

  return (
    <AuthProvider>
      <Suspense fallback={<LaunchScreen />}>
        <AppShell>{children}</AppShell>
      </Suspense>
      <OfflineBanner />
      <UpdatePrompt />
      <Toasts />
    </AuthProvider>
  )
}
