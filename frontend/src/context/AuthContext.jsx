'use client'
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, getToken, setToken } from '@/lib/api'
import { disablePush, syncPush } from '@/lib/push'

const AuthContext = createContext(null)
const USER_KEY = 'isha_user'

// The logged-in user is remembered on the phone, so the app still opens when there's no signal.
const getCachedUser = () => {
  try { return JSON.parse(localStorage.getItem(USER_KEY)) } catch { return null }
}
const cacheUser = (u) => (u ? localStorage.setItem(USER_KEY, JSON.stringify(u)) : localStorage.removeItem(USER_KEY))

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(() => (getToken() ? getCachedUser() : null))
  const [loading, setLoading] = useState(() => Boolean(getToken()) && !getCachedUser())

  const setUser = useCallback((u) => {
    cacheUser(u)
    setUserState(u)
  }, [])

  // On app start: confirm the session with the server and renew it for another 7 days.
  useEffect(() => {
    if (!getToken()) return
    api('/auth/me')
      .then((d) => {
        if (d.token) setToken(d.token)
        setUser(d.user)
        syncPush()
      })
      .catch((err) => {
        // Only a real "not logged in" answer logs the user out. No signal or a server hiccup keeps them in.
        if (err.status === 401) setUser(null)
      })
      .finally(() => setLoading(false))
  }, [setUser])

  // Any 401 from the API logs the user out.
  useEffect(() => {
    const onLogout = () => { disablePush(); setUser(null) }
    window.addEventListener('auth:logout', onLogout)
    return () => window.removeEventListener('auth:logout', onLogout)
  }, [setUser])

  const login = useCallback(async (email, password) => {
    const d = await api('/auth/login', { method: 'POST', body: { email, password } })
    setToken(d.token)
    setUser(d.user)
    syncPush()
    return d.user
  }, [setUser])

  const logout = useCallback(async () => {
    // While still signed in, so the server can forget this phone. Never holds up logging out.
    await Promise.race([disablePush(), new Promise((r) => setTimeout(r, 2000))])
    setToken(null)
    setUser(null)
  }, [setUser])

  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext)
