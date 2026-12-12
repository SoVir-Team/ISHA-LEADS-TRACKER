'use client'
import '@/lib/installPrompt' // must load early to catch the browser's install prompt
import { Suspense, useEffect, useState } from 'react'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from '@/context/AuthContext'
import AppShell from './AppShell'
import LaunchScreen from './LaunchScreen'
import OfflineBanner from './OfflineBanner'
import UpdatePrompt from './UpdatePrompt'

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
      <Toaster
        position="top-center"
        // bottom: auto keeps the (invisible) toast layer from covering the page. Chrome's
        // <geolocation> button refuses taps while anything at all lies over it.
        containerStyle={{ top: 'calc(env(safe-area-inset-top) + 12px)', bottom: 'auto' }}
        toastOptions={{
          duration: 3000,
          style: {
            background: 'var(--surface)',
            color: 'var(--fg)',
            borderRadius: '999px',
            padding: '10px 18px',
            fontWeight: 500,
            fontSize: '15px',
            letterSpacing: '-0.005em',
            boxShadow: 'var(--shadow-lg), inset 0 0 0 1px var(--line)',
          },
          success: { iconTheme: { primary: 'var(--ok)', secondary: 'var(--surface)' } },
          error: { iconTheme: { primary: 'var(--bad)', secondary: 'var(--surface)' } },
        }}
      />
    </AuthProvider>
  )
}
