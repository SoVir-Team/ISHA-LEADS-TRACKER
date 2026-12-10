import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { initials } from '../api'
import { navItems } from './nav'
import Icon from './Icon'

// Fixed left navigation for laptops and desktops.
export default function Sidebar() {
  const { user, logout } = useAuth()
  const items = navItems(user.role)

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 flex-col border-r border-line bg-surface/70 px-4 pt-6 pb-5 backdrop-blur-xl lg:flex">
      <NavLink to="/" className="mb-8 flex items-center gap-3 px-2">
        <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-[0.9rem] bg-[#f8f6ef] shadow-sm ring-1 ring-black/5">
          <img src="/pwa-192x192.png" alt="" className="h-full w-full object-cover" />
        </span>
        <span className="leading-tight">
          <span className="block font-[family-name:var(--font-display)] text-xl font-extrabold tracking-tight">Leads</span>
          <span className="block text-xs font-bold tracking-wider text-gold-strong">by ISHA</span>
        </span>
      </NavLink>

      <nav className="flex flex-1 flex-col gap-1" aria-label="Main">
        {items.map((item) =>
          item.primary ? (
            <NavLink key={item.to} to={item.to} viewTransition className="btn-gold mb-3 justify-start px-4">
              <Icon name="plus" className="h-5 w-5" strokeWidth={2.6} /> {item.label}
            </NavLink>
          ) : (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              viewTransition
              className={({ isActive }) =>
                `pressable flex h-11 items-center gap-3 rounded-xl px-3 text-[0.9375rem] font-semibold ${
                  isActive ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2 hover:text-fg'
                }`
              }
            >
              <Icon name={item.icon} className="h-5 w-5" />
              {item.label}
            </NavLink>
          ),
        )}
      </nav>

      <div className="card flex items-center gap-3 p-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-bold text-gold">{initials(user.name)}</span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">{user.name}</div>
          <div className="t-overline text-gold-strong">{user.role}</div>
        </div>
        <button onClick={logout} className="icon-btn h-9 w-9 text-muted" aria-label="Log out" title="Log out">
          <Icon name="logout" className="h-[1.125rem] w-[1.125rem]" />
        </button>
      </div>
    </aside>
  )
}
