'use client'
import { useAuth } from '@/context/AuthContext'
import { haptic } from '@/lib/api'
import { Link, useIsActive } from '@/lib/router'
import { navItems } from './nav'
import Icon from './Icon'

// Floating ivory glass tab bar for phones and tablets (laptops and desktops use the sidebar).
export default function TabBar() {
  const { user } = useAuth()
  const isActive = useIsActive()
  const items = navItems(user.role).filter((i) => !i.desktopOnly)

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,var(--safe-bottom))] lg:hidden" aria-label="Main">
      <div className="glass mx-auto flex h-[var(--tabbar-h)] max-w-md items-stretch justify-around rounded-[1.625rem] px-1.5 shadow-[var(--shadow-lg)]">
        {items.map((item) => {
          if (item.primary) {
            return (
              <Link key={item.to} to={item.to} onClick={() => haptic()} className="pressable flex flex-1 items-center justify-center" aria-label={item.label}>
                <span className="btn-gold h-12 w-12 min-h-0 rounded-full p-0">
                  <Icon name="plus" className="h-[1.375rem] w-[1.375rem]" weight="bold" />
                </span>
              </Link>
            )
          }
          const active = isActive(item.to, item.end)
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => haptic(6)}
              aria-current={active ? 'page' : undefined}
              className={`pressable relative flex flex-1 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium tracking-[0.01em] ${
                active ? 'text-fg' : 'text-faint'
              }`}
            >
              <Icon name={item.icon} className="h-6 w-6" weight={active ? 'fill' : 'light'} />
              {item.label}
              <span className={`absolute bottom-1.5 h-[3px] w-[3px] rounded-full bg-gold transition-opacity duration-200 ${active ? 'opacity-100' : 'opacity-0'}`} />
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
