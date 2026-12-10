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

export default function Home() {
  const { user } = useAuth()
  const isAdmin = user.role === 'admin'
  const [mine, setMine] = useState(null)
  const [team, setTeam] = useState(null)
  const recent = useLeads('/leads/mine?page=1')

  useEffect(() => {
    api('/leads/mine/stats').then(setMine).catch(() => {})
    if (isAdmin) api('/leads/stats').then(setTeam).catch(() => {})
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
