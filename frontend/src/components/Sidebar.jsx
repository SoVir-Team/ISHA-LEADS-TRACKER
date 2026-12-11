'use client'
import { useAuth } from '@/context/AuthContext'
import { initials } from '@/lib/api'
import { Link, useIsActive } from '@/lib/router'
import { Monogram, Wordmark } from './Brand'
import { navItems } from './nav'
import Icon from './Icon'

// Fixed left navigation for laptops and desktops.
export default function Sidebar() {
  const { user, logout } = useAuth()
  const isActive = useIsActive()
  const items = navItems(user.role)
  const primary = items.find((i) => i.primary)
  const rest = items.filter((i) => !i.primary)

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[17rem] flex-col border-r border-line bg-surface/60 px-5 pt-7 pb-5 backdrop-blur-xl lg:flex">
      <Link to="/" className="mb-9 flex items-center gap-3 px-1">
        <Monogram size={42} />
        <Wordmark />
      </Link>

      <Link to={primary.to} className="btn-gold mb-7 w-full">
        <Icon name="plus" className="h-[1.125rem] w-[1.125rem]" weight="bold" /> {primary.label}
      </Link>

      <div className="t-overline mb-2 px-3 text-faint">Menu</div>
      <nav className="flex flex-1 flex-col gap-0.5" aria-label="Main">
        {rest.map((item) => {
          const active = isActive(item.to, item.end)
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={active ? 'page' : undefined}
              className={`pressable row-hover relative flex h-11 items-center gap-3 rounded-xl px-3 text-[0.9375rem] ${
                active ? 'bg-surface font-medium text-fg shadow-[var(--shadow-sm),inset_0_0_0_1px_var(--line)]' : 'text-muted'
              }`}
            >
              {active && <span className="absolute top-1/2 left-0 h-5 w-[2px] -translate-y-1/2 rounded-full bg-gold" />}
              <Icon name={item.icon} className="h-5 w-5" weight={active ? 'fill' : 'light'} />
              {item.label}
            </Link>
          )
        })}
      </nav>

      <div className="gold-rule mb-4" />
      <div className="flex items-center gap-3 px-1">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy font-[family-name:var(--font-display)] text-[0.9375rem] text-champagne ring-1 ring-[#c9a96c]/50">
          {initials(user.name)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{user.name}</div>
          <div className="text-xs capitalize text-muted">{user.role}</div>
        </div>
        <button onClick={logout} className="icon-btn h-9 w-9 text-muted" aria-label="Log out" title="Log out">
          <Icon name="logout" className="h-[1.125rem] w-[1.125rem]" />
        </button>
      </div>
    </aside>
  )
}
