'use client'
// Thin layer over Next.js navigation, so screens use one small, familiar API.
import NextLink from 'next/link'
import { usePathname, useRouter, useSearchParams as useNextSearchParams } from 'next/navigation'
import { useCallback, useEffect } from 'react'

// Lead pages use ?id= because a static export can't serve unknown /leads/:id paths.
export const leadHref = (id) => `/lead?id=${encodeURIComponent(id)}`
export const editLeadHref = (id) => `/lead/edit?id=${encodeURIComponent(id)}`

// Page changes cross-fade where the browser supports View Transitions (Chrome, Edge, Safari 18+).
function withTransition(go) {
  if (typeof document !== 'undefined' && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.startViewTransition(go)
  } else go()
}

export function Link({ to, href, replace, viewTransition: _vt, ...rest }) {
  return <NextLink href={to ?? href} replace={replace} {...rest} />
}

export function useNavigate() {
  const router = useRouter()
  return useCallback((to, { replace = false } = {}) => {
    if (typeof to === 'number') return router.back()
    withTransition(() => (replace ? router.replace(to) : router.push(to)))
  }, [router])
}

// [params, setParams] like URLSearchParams, kept in the address so Back restores filters.
export function useSearchParams() {
  const params = useNextSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const setParams = useCallback((next) => {
    const q = new URLSearchParams(next).toString()
    router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false })
  }, [router, pathname])
  return [params, setParams]
}

// Paths without the trailing slash the static export adds ("/leads/new/" -> "/leads/new").
export const cleanPath = (p) => (p && p.length > 1 ? p.replace(/\/+$/, '') : p || '/')

export function useLocation() {
  return { pathname: cleanPath(usePathname()) }
}

// Is `to` the current section? `end` matches only the exact path (used for Home).
export function useIsActive() {
  const { pathname } = useLocation()
  return (to, end = false) => (end ? pathname === to : pathname === to || pathname.startsWith(`${to}/`))
}

export function Navigate({ to, replace = true }) {
  const router = useRouter()
  useEffect(() => { if (replace) router.replace(to); else router.push(to) }, [router, to, replace])
  return null
}

// Back goes to the previous screen only if the user got here inside the app;
// a screen opened from a link or a fresh start goes to its parent instead.
let inAppSteps = 0
let lastPath = null
export function useTrackNavigation() {
  const { pathname } = useLocation()
  useEffect(() => {
    if (lastPath !== null && lastPath !== pathname) inAppSteps += 1
    lastPath = pathname
  }, [pathname])
}
export const canGoBack = () => inAppSteps > 0
export const noteBack = () => { inAppSteps = Math.max(0, inAppSteps - 2) }
