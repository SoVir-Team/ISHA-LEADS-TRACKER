import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { haptic } from '../api'
import { navItems } from './nav'
import Icon from './Icon'

// Floating glass tab bar for phones and tablets (hidden on laptops/desktops, which use the sidebar).
export default function TabBar() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const items = navItems(user.role).filter((i) => !i.desktopOnly)

  // Forms are full-screen tasks: no tab bar, like a native modal.
  if (pathname === '/leads/new' || pathname.endsWith('/edit')) return null

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.625rem,var(--safe-bottom))] lg:hidden"
      aria-label="Main"
    >
      <div className="glass mx-auto flex h-[var(--tabbar-h)] max-w-md items-stretch justify-around rounded-[1.75rem] px-1.5 shadow-[var(--shadow-lg)] ring-1 ring-line">
        {items.map((item) =>
          item.primary ? (
            <NavLink
              key={item.to}
              to={item.to}
              viewTransition
              onClick={() => haptic()}
              className="pressable flex flex-1 items-center justify-center"
              aria-label={item.label}
            >
              <span className="btn-gold flex h-12 w-12 min-h-0 items-center justify-center rounded-2xl p-0">
                <Icon name="plus" className="h-6 w-6" strokeWidth={2.6} />
              </span>
            </NavLink>
          ) : (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              viewTransition
              onClick={() => haptic(6)}
              className={({ isActive }) =>
                `pressable flex flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[0.6875rem] font-semibold tracking-wide ${
                  isActive ? 'text-accent' : 'text-faint'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className={`flex h-8 w-12 items-center justify-center rounded-full transition-colors duration-200 ${isActive ? 'bg-accent-soft' : ''}`}>
                    <Icon name={item.icon} className="h-[1.375rem] w-[1.375rem]" strokeWidth={isActive ? 2.4 : 2} />
                  </span>
                  {item.label}
                </>
              )}
            </NavLink>
          ),
        )}
      </div>
    </nav>
  )
}
