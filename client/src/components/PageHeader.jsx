import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import Icon from './Icon'

/**
 * iOS-style header: a large title in the page, and a slim translucent bar that
 * fades in with a small title once the large one scrolls away.
 * `back`: path to go to when there's no history (e.g. opened from a link). Omit for no back button.
 */
export default function PageHeader({ title, subtitle, eyebrow, back, actions, children }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  // Main sections are in the desktop sidebar, so they need no back arrow there.
  const isSection = ['/', '/leads/mine', '/admin/leads', '/admin/staff', '/account'].includes(pathname)
  const sentinel = useRef(null)
  const [compact, setCompact] = useState(false)

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setCompact(!e.isIntersecting), { rootMargin: '-56px 0px 0px 0px' })
    if (sentinel.current) io.observe(sentinel.current)
    return () => io.disconnect()
  }, [])

  const goBack = () => {
    if (window.history.state?.idx > 0) navigate(-1, { viewTransition: true })
    else navigate(back, { replace: true, viewTransition: true })
  }

  return (
    <>
      <div
        className={`sticky top-0 z-30 -mx-4 pt-safe transition-[background-color,box-shadow] duration-200 sm:-mx-6 lg:-mx-10 ${
          compact ? 'glass shadow-[0_0.5px_0_var(--line)]' : ''
        }`}
      >
        <div className="grid h-13 grid-cols-[minmax(2.75rem,1fr)_auto_minmax(2.75rem,1fr)] items-center gap-2 px-2 sm:px-4 lg:px-8">
          <div className="flex">
            {back && (
              <button onClick={goBack} className={`icon-btn -ml-1 gap-0.5 px-1 font-semibold ${isSection ? 'lg:hidden' : ''}`} aria-label="Go back">
                <Icon name="back" className="h-6 w-6" strokeWidth={2.4} />
              </button>
            )}
          </div>
          <div
            className={`max-w-[60vw] truncate text-center t-headline transition-[opacity,transform] duration-200 ${
              compact ? 'opacity-100' : 'translate-y-1 opacity-0'
            }`}
            aria-hidden={!compact}
          >
            {title}
          </div>
          <div className="flex items-center justify-end gap-1">{actions}</div>
        </div>
      </div>

      <header className="mb-5 animate-rise">
        {eyebrow && <div className="t-overline mb-1.5 text-gold-strong">{eyebrow}</div>}
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="t-display break-words">{title}</h1>
            {subtitle && <p className="mt-1 text-[0.9375rem] text-muted">{subtitle}</p>}
          </div>
          {children}
        </div>
        <div ref={sentinel} className="h-px" />
      </header>
    </>
  )
}
