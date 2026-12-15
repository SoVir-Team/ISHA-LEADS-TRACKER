'use client'
import { useEffect, useState } from 'react'
import { Link } from '@/lib/router'
import { api } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import useLeads from '@/hooks/useLeads'
import PageHeader from '@/components/PageHeader'
import LeadTable from '@/components/LeadTable'
import UpcomingReminders from '@/components/UpcomingReminders'
import InstallBanner from '@/components/InstallBanner'
import { LeadListSkeleton, Block } from '@/components/Skeleton'
import Icon from '@/components/Icon'
import EmptyState from '@/components/EmptyState'

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

const DOT = { ok: 'bg-ok', warn: 'bg-warn', gold: 'bg-gold', ink: 'bg-fg' }

function Stat({ label, value, dot, to }) {
  const body = (
    <>
      <span className="flex items-center gap-2 t-caption text-muted">
        <span className={`h-1.5 w-1.5 rounded-full ${DOT[dot]}`} aria-hidden="true" />
        {label}
      </span>
      <span className="mt-4 block t-num text-[2.5rem] leading-none">
        {value ?? <Block className="h-9 w-12" />}
      </span>
    </>
  )
  return to ? (
    <Link to={to} className="card pressable hover-lift block p-4 sm:p-5">{body}</Link>
  ) : (
    <div className="card p-4 sm:p-5">{body}</div>
  )
}

function Stats({ title, data, link }) {
  const s = data?.byStatus
  const q = (status) => (link ? `${link}?status=${encodeURIComponent(status)}` : undefined)
  return (
    <section className="mt-9">
      <h2 className="mb-3.5 t-overline text-muted">{title}</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <Stat label="Total leads" value={data?.total} dot="ink" to={link} />
        <Stat label="Interested" value={s?.Interested} dot="ok" to={q('Interested')} />
        <Stat label="Follow-up" value={s?.['Follow-up']} dot="warn" to={q('Follow-up')} />
        <Stat label="This week" value={data?.week} dot="gold" />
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
    <section className="mt-9">
      <div className="mb-3.5 flex items-end justify-between">
        <h2 className="t-overline text-muted">Top areas</h2>
        <Link to="/leads/all" className="text-sm font-medium text-gold-strong">All areas</Link>
      </div>
      <ul className="group-list">
        {top.map((a, i) => (
          <li key={a.area}>
            <Link to={`/leads/all?area=${encodeURIComponent(a.area)}`} className="row-hover flex items-center gap-4 px-4 py-3.5 active:bg-surface-2 sm:px-5">
              <span className="w-5 shrink-0 t-num text-[0.9375rem] text-faint">{i + 1}</span>
              <span className="w-28 shrink-0 truncate font-medium sm:w-44">{a.area}</span>
              <span className="h-px flex-1 bg-line" aria-hidden="true">
                <span className="block h-[3px] -translate-y-px rounded-full bg-gold" style={{ width: `${Math.max(6, (a.count / max) * 100)}%` }} />
              </span>
              <span className="w-8 shrink-0 text-right t-num text-lg">{a.count}</span>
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
  const [teamDenied, setTeamDenied] = useState(false)
  const [areas, setAreas] = useState([])
  const recent = useLeads('/leads/mine?page=1')

  useEffect(() => {
    api('/leads/mine/stats').then(setMine).catch(() => {})
    api('/leads/stats').then(setTeam).catch((e) => setTeamDenied(e.status === 403))
    if (isAdmin) {
      api('/leads/areas').then((d) => setAreas(d.areas)).catch(() => {})
    }
  }, [isAdmin])

  const items = recent.data?.items.slice(0, 5)

  return (
    <div>
      <PageHeader eyebrow={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} title={`${greeting()}, ${user.name.split(' ')[0]}`} />

      {/* Hero action: the one thing staff do most */}
      <Link
        to="/leads/new"
        className="pressable relative isolate block overflow-hidden rounded-[1.375rem] bg-navy p-6 text-ivory ring-1 ring-[#c9a96c]/15 shadow-[0_24px_48px_-24px_rgba(15,27,45,0.9)] animate-rise sm:p-7"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -top-24 -right-16 h-64 w-64 rounded-full border border-[#c9a96c]/20" />
          <div className="absolute -top-12 -right-4 h-40 w-40 rounded-full border border-[#c9a96c]/15" />
          <div className="absolute inset-0 bg-[radial-gradient(80%_100%_at_0%_100%,#1b2d4a_0%,transparent_60%)]" />
        </div>
        <div className="flex items-center gap-5">
          <div className="min-w-0 flex-1">
            <div className="t-overline text-champagne/90">At a site visit?</div>
            <div className="mt-2 font-[family-name:var(--font-display)] text-[1.75rem] leading-tight font-[400] tracking-[-0.015em] sm:text-[2rem]">
              Record a new lead
            </div>
            <div className="mt-1.5 text-sm text-ivory/60">Owner, phone, area, status and photos</div>
          </div>
          <span className="btn-gold h-14 w-14 min-h-0 shrink-0 rounded-full p-0">
            <Icon name="plus" className="h-6 w-6" weight="bold" />
          </span>
        </div>
      </Link>

      <UpcomingReminders />

      <Stats title={isAdmin ? 'Your leads' : 'Your numbers'} data={mine} link="/leads/mine" />
      {/* Only for those allowed to see everyone's leads */}
      {!teamDenied && (team || isAdmin || user.canViewAll) && <Stats title="Whole team" data={team} link="/leads/all" />}
      {isAdmin && <TopAreas areas={areas} />}

      <div className={`mt-3 grid ${isAdmin ? 'grid-cols-2' : 'grid-cols-1'} gap-3 lg:hidden`}>
        <Link to="/leads/all" className="btn-plain justify-start"><Icon name="stack" className="h-5 w-5 text-gold-strong" /> All leads</Link>
        {isAdmin && <Link to="/admin/staff" className="btn-plain justify-start"><Icon name="users" className="h-5 w-5 text-gold-strong" /> Team</Link>}
      </div>

      <section className="mt-10">
        <div className="mb-4 flex items-end justify-between">
          <h2 className="t-title">Recent leads</h2>
          {recent.data?.total > 0 && (
            <Link to="/leads/mine" className="text-sm font-medium text-gold-strong">See all</Link>
          )}
        </div>
        {!recent.data && !recent.error && <LeadListSkeleton rows={3} />}
        {recent.error && <p className="card p-6 text-center font-medium text-bad">{recent.error}</p>}
        {items?.length === 0 && (
          <EmptyState icon="note" title="No leads yet" text="Your first site visit will show up here." />
        )}
        {items?.length > 0 && <LeadTable leads={items} />}
      </section>

      <InstallBanner className="mt-8" />
    </div>
  )
}
