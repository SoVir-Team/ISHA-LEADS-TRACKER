import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Icon from '../components/Icon'
import InstallBanner from '../components/InstallBanner'

const cards = [
  { to: '/leads/new', title: 'Create Lead', text: 'Record a new site visit', icon: 'plus', primary: true },
  { to: '/leads/mine', title: 'My Leads', text: 'Leads you have collected', icon: 'list' },
  { to: '/admin/leads', title: 'All Leads', text: 'Leads from every staff member', icon: 'users', admin: true },
  { to: '/admin/staff', title: 'Add Staff', text: 'Create and manage staff logins', icon: 'userPlus', admin: true },
]

export default function Home() {
  const { user } = useAuth()
  const visible = cards.filter((c) => !c.admin || user.role === 'admin')

  return (
    <div>
      <h1 className="text-2xl font-bold text-navy-dark">Hello, {user.name.split(' ')[0]} 👋</h1>
      <p className="mt-1 text-slate-500">What would you like to do?</p>

      <div className="mt-6 grid grid-cols-2 gap-4">
        {visible.map((c) => (
          <Link
            key={c.to}
            to={c.to}
            className={`group flex min-h-40 flex-col justify-between rounded-2xl p-5 shadow-sm ring-1 transition active:scale-[0.98] ${
              c.primary
                ? 'bg-navy text-white ring-navy hover:bg-navy-dark'
                : 'bg-white text-ink ring-black/5 hover:ring-navy/30'
            }`}
          >
            <span className={`flex h-12 w-12 items-center justify-center rounded-xl ${c.primary ? 'bg-gold text-navy-dark' : 'bg-mist text-navy'}`}>
              <Icon name={c.icon} className="h-6 w-6" />
            </span>
            <span>
              <span className="block text-lg font-bold leading-tight">{c.title}</span>
              <span className={`mt-1 block text-sm ${c.primary ? 'text-white/75' : 'text-slate-500'}`}>{c.text}</span>
            </span>
          </Link>
        ))}
      </div>

      <InstallBanner />

      <Link to="/account" className="mt-6 flex items-center justify-center gap-1.5 text-sm font-semibold text-navy hover:underline">
        My account · Change password
      </Link>
    </div>
  )
}
