import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'
import useLeads from '../hooks/useLeads'
import PageHeader from '../components/PageHeader'
import LeadTable from '../components/LeadTable'
import InstallBanner from '../components/InstallBanner'
import { LeadListSkeleton, Block } from '../components/Skeleton'
import Icon from '../components/Icon'

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

function Stat({ label, value, icon, tone, to }) {
  const body = (
    <>
      <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tone}`}>
        <Icon name={icon} className="h-[1.125rem] w-[1.125rem]" strokeWidth={2.3} />
      </span>
      <span className="mt-3 block font-[family-name:var(--font-display)] text-[1.75rem] leading-none font-extrabold tracking-tight tabular-nums">
        {value ?? <Block className="h-7 w-10" />}
      </span>
      <span className="mt-1 block t-caption font-semibold text-muted">{label}</span>
    </>
  )
  return to ? (
    <Link to={to} viewTransition className="card pressable block p-4 hover:shadow-[var(--shadow-md)]">{body}</Link>
  ) : (
    <div className="card p-4">{body}</div>
  )
}

function Stats({ title, data, link }) {
  const s = data?.byStatus
  const q = (status) => (link ? `${link}?status=${encodeURIComponent(status)}` : undefined)
  return (
    <section className="mt-7">
      <h2 className="mb-3 t-overline text-faint">{title}</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Total leads" value={data?.total} icon="stack" tone="bg-accent-soft text-accent" to={link} />
        <Stat label="Interested" value={s?.Interested} icon="flame" tone="bg-ok-soft text-ok" to={q('Interested')} />
        <Stat label="Follow-up" value={s?.['Follow-up']} icon="clock" tone="bg-warn-soft text-warn" to={q('Follow-up')} />
        <Stat label="This week" value={data?.week} icon="trend" tone="bg-gold-soft text-gold-strong" />
      </div>
    </section>
  )
}

// Admin: where the team's leads come from, busiest areas first. Tap to see that area.
function TopAreas({ areas }) {
  const named = areas.filter((a) => a.area)
  if (named.length < 2) return null
  const top = named.slice(0, 6)
  const max = top[0].count
  return (
    <section className="mt-7">
      <div className="mb-3 flex items-end justify-between">
        <h2 className="t-overline text-faint">Top areas</h2>
        <Link to="/admin/leads" viewTransition className="text-sm font-semibold text-accent">All areas</Link>
      </div>
      <ul className="group-list">
        {top.map((a) => (
          <li key={a.area}>
            <Link to={`/admin/leads?area=${encodeURIComponent(a.area)}`} viewTransition className="flex items-center gap-3 px-4 py-3 active:bg-surface-2">
              <Icon name="pin" className="h-4 w-4 shrink-0 text-accent" />
              <span className="w-28 shrink-0 truncate font-semibold sm:w-40">{a.area}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                <span className="block h-full rounded-full bg-accent/70" style={{ width: `${Math.max(6, (a.count / max) * 100)}%` }} />
              </span>
              <span className="w-8 shrink-0 text-right font-semibold tabular-nums">{a.count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function Home() {
  const { user } = useAuth()
  const isAdmin = user.role === 'admin'
  const [mine, setMine] = useState(null)
  const [team, setTeam] = useState(null)
  const [areas, setAreas] = useState([])
  const recent = useLeads('/leads/mine?page=1')

  useEffect(() => {
    api('/leads/mine/stats').then(setMine).catch(() => {})
    if (isAdmin) {
      api('/leads/stats').then(setTeam).catch(() => {})
      api('/leads/areas').then((d) => setAreas(d.areas)).catch(() => {})
    }
  }, [isAdmin])

  const items = recent.data?.items.slice(0, 5)

  return (
    <div>
      <PageHeader eyebrow={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} title={`${greeting()}, ${user.name.split(' ')[0]}`} />

      {/* Hero action */}
      <Link
        to="/leads/new"
        viewTransition
        className="pressable relative block overflow-hidden rounded-[1.75rem] bg-navy p-5 text-white shadow-[0_20px_40px_-18px_rgba(0,48,128,0.8)] animate-rise sm:p-6"
      >
        <div aria-hidden="true" className="absolute -top-16 -right-10 h-48 w-48 rounded-full bg-[#e6d3a3]/30 blur-3xl" />
        <div aria-hidden="true" className="absolute -bottom-20 left-10 h-40 w-40 rounded-full bg-[#2f6bff]/40 blur-3xl" />
        <div className="relative flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <div className="t-overline text-[#e6d3a3]">At a site visit?</div>
            <div className="mt-1 font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-tight">Create a new lead</div>
            <div className="mt-1 text-sm text-white/70">Owner, phone, address, status and photos</div>
          </div>
          <span className="btn-gold h-14 w-14 min-h-0 shrink-0 rounded-2xl p-0">
            <Icon name="plus" className="h-7 w-7" strokeWidth={2.6} />
          </span>
        </div>
      </Link>

      <Stats title={isAdmin ? 'Your leads' : 'Your numbers'} data={mine} link="/leads/mine" />
      {isAdmin && <Stats title="Whole team" data={team} link="/admin/leads" />}
      {isAdmin && <TopAreas areas={areas} />}

      {isAdmin && (
        <div className="mt-3 grid grid-cols-2 gap-3 lg:hidden">
          <Link to="/admin/leads" viewTransition className="btn-plain justify-start"><Icon name="stack" className="h-5 w-5 text-accent" /> All leads</Link>
          <Link to="/admin/staff" viewTransition className="btn-plain justify-start"><Icon name="users" className="h-5 w-5 text-accent" /> Team</Link>
        </div>
      )}

      <section className="mt-8">
        <div className="mb-3 flex items-end justify-between">
          <h2 className="t-title">Recent leads</h2>
          {recent.data?.total > 0 && (
            <Link to="/leads/mine" viewTransition className="text-sm font-semibold text-accent">See all</Link>
          )}
        </div>
        {!recent.data && !recent.error && <LeadListSkeleton rows={3} />}
        {recent.error && <p className="card p-6 text-center font-semibold text-bad">{recent.error}</p>}
        {items?.length === 0 && (
          <div className="card flex flex-col items-center px-6 py-10 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gold-soft text-gold-strong"><Icon name="sparkle" className="h-7 w-7" /></span>
            <p className="mt-4 t-headline">No leads yet</p>
            <p className="mt-1 text-sm text-muted">Your first site visit will show up here.</p>
          </div>
        )}
        {items?.length > 0 && <LeadTable leads={items} />}
      </section>

      <InstallBanner className="mt-8" />
    </div>
  )
}
