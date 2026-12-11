'use client'
import { useEffect } from 'react'
import { useAuth } from '@/context/AuthContext'
import { Navigate, useLocation, useTrackNavigation } from '@/lib/router'
import LaunchScreen from './LaunchScreen'
import Sidebar from './Sidebar'
import TabBar from './TabBar'

const PUBLIC = ['/login']
const isAdminPath = (p) => p.startsWith('/admin')
export const isFormPath = (p) => p === '/leads/new' || p.endsWith('/edit')

// Decides who may see which screen, and wraps signed-in screens in the navigation.
export default function AppShell({ children }) {
  const { user, loading } = useAuth()
  const { pathname } = useLocation()
  useTrackNavigation()

  // New screens open at the top, like a native app.
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])

  if (loading) return <LaunchScreen />

  if (PUBLIC.includes(pathname)) return user ? <Navigate to="/" /> : children
  if (!user) return <Navigate to="/login" />
  if (isAdminPath(pathname) && user.role !== 'admin') return <Navigate to="/" />

  const form = isFormPath(pathname)
  return (
    <div className="min-h-dvh lg:pl-[17rem]">
      <Sidebar />
      <main
        className={`mx-auto w-full max-w-[1120px] px-4 sm:px-6 lg:px-12 lg:pb-16 ${
          form ? 'pb-[calc(var(--safe-bottom)+7rem)]' : 'pb-[calc(var(--tabbar-h)+var(--safe-bottom)+2.5rem)]'
        }`}
      >
        {children}
      </main>
      {!form && <TabBar />}
    </div>
  )
}
