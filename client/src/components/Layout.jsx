import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Icon from './Icon'

export default function Layout({ children }) {
  const { user, logout } = useAuth()

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 bg-navy text-white shadow-md">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-2.5">
          <Link to="/" className="flex items-center gap-2.5">
            <img src="/isha-logo.webp" alt="ISHA" className="h-10 w-auto rounded-md" />
            <span className="leading-tight">
              <span className="block text-lg font-bold tracking-wide">Leads</span>
              <span className="block text-xs font-semibold text-gold">by Isha</span>
            </span>
          </Link>
          <div className="ml-auto flex items-center gap-3">
            <Link to="/account" className="rounded-lg px-2 py-1 text-right leading-tight hover:bg-white/10" title="My account">
              <div className="max-w-[9rem] truncate text-sm font-semibold">{user.name}</div>
              <div className="text-xs font-semibold uppercase tracking-wider text-gold">{user.role}</div>
            </Link>
            <button
              onClick={logout}
              className="rounded-lg p-2 text-white/90 hover:bg-white/10"
              aria-label="Log out"
              title="Log out"
            >
              <Icon name="logout" />
            </button>
          </div>
        </div>
        <div className="h-0.5 bg-gold" />
      </header>
      <main className="mx-auto max-w-5xl px-4 pt-5 pb-[max(2.5rem,env(safe-area-inset-bottom))]">{children}</main>
    </div>
  )
}
