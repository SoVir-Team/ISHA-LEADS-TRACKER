'use client'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from '@/lib/router'
import { api, STATUSES } from '@/lib/api'
import { isPicked } from '@/lib/statuses'
import { useAuth } from '@/context/AuthContext'
import useLeads from '@/hooks/useLeads'
import LeadTable from '@/components/LeadTable'
import { serialStart } from '@/lib/paging'
import ExportSheet from '@/components/ExportSheet'
import Pagination from '@/components/Pagination'
import PageHeader from '@/components/PageHeader'
import SearchField from '@/components/SearchField'
import EmptyState from '@/components/EmptyState'
import Sheet from '@/components/Sheet'
import { LeadListSkeleton } from '@/components/Skeleton'
import Icon from '@/components/Icon'
import { namedFirst } from '@/lib/areaCache'

const FILTER_KEYS = ['search', 'staff', 'status', 'area', 'from', 'to']
const NO_AREA = '__none'
const areaLabel = (a) => (a === NO_AREA || !a ? 'No area' : a)
const shortDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

export default function AllLeads() {
  const { user } = useAuth()
  // Filters live in the URL, so they survive opening a lead and coming back.
  const [params, setParams] = useSearchParams()
  const [staffList, setStaffList] = useState([])
  const [searchText, setSearchText] = useState(params.get('search') || '')
  const [sheet, setSheet] = useState(false)

  const [areas, setAreas] = useState([])
  const [areaSearch, setAreaSearch] = useState('')

  useEffect(() => {
    api('/leads/staff').then((d) => setStaffList(d.staff)).catch(() => {})
    api('/leads/areas').then((d) => setAreas(namedFirst(d.areas))).catch(() => {})
  }, [])

  const update = (changes) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    if (!('page' in changes)) next.delete('page')
    setParams(next, { replace: true })
  }

  useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get('search') || '') !== searchText.trim()) update({ search: searchText.trim() })
    }, 350)
    return () => clearTimeout(t)
  }, [searchText]) // eslint-disable-line react-hooks/exhaustive-deps

  const query = new URLSearchParams()
  for (const k of [...FILTER_KEYS, 'page']) if (params.get(k)) query.set(k, params.get(k))
  const { data, error, loading, denied } = useLeads(`/leads?${query}`)

  const staff = params.get('staff'), status = params.get('status'), area = params.get('area'), from = params.get('from'), to = params.get('to')
  const staffName = staffList.find((s) => s.id === staff)?.name
  const hasFilters = FILTER_KEYS.some((k) => params.get(k))
  const extraCount = [staff, status, area, from || to].filter(Boolean).length
  const clear = () => { setSearchText(''); setParams({}, { replace: true }) }

  const areaKey = (a) => a.area || NO_AREA
  const shownAreas = areaSearch.trim()
    ? areas.filter((a) => areaLabel(a.area).toLowerCase().includes(areaSearch.trim().toLowerCase()))
    : areas
  const areaChip = (a) => (
    <button key={areaKey(a)} className="chip shrink-0" aria-pressed={area === areaKey(a)}
      onClick={() => update({ area: area === areaKey(a) ? '' : areaKey(a) })}>
      {areaLabel(a.area)} <span className="text-faint">{a.count}</span>
    </button>
  )

  const filterControls = (
    <div className="space-y-5">
      <div>
        <span className="label">Area</span>
        {areas.length > 12 && (
          <input className="input mb-3" value={areaSearch} onChange={(e) => setAreaSearch(e.target.value)}
            placeholder="Find an area" aria-label="Find an area" autoComplete="off" />
        )}
        <div className="flex max-h-56 flex-wrap gap-2 overflow-y-auto">
          {shownAreas.map(areaChip)}
          {shownAreas.length === 0 && <span className="t-caption text-faint">{areas.length ? 'No area matches' : 'No areas yet'}</span>}
        </div>
      </div>
      <div>
        <span className="label">Collected by</span>
        <select className="input appearance-none" value={staff || ''} onChange={(e) => update({ staff: e.target.value })} aria-label="Filter by staff">
          <option value="">Everyone</option>
          {staffList.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </div>
      <div>
        <span className="label">Status</span>
        <div className="flex flex-wrap gap-2">
          <button className="chip" aria-pressed={!status} onClick={() => update({ status: '' })}>All</button>
          {STATUSES.map((s) => (
            <button key={s} className="chip" aria-pressed={isPicked(status, s)} onClick={() => update({ status: status === s ? '' : s })}>{s}</button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="label">From</span>
          <input type="date" className="input" value={from || ''} max={to || undefined} onChange={(e) => update({ from: e.target.value })} />
        </label>
        <label className="block">
          <span className="label">To</span>
          <input type="date" className="input" value={to || ''} min={from || undefined} onChange={(e) => update({ to: e.target.value })} />
        </label>
      </div>
    </div>
  )

  // The server decides; the remembered account only chooses what to draw while waiting for it.
  if (denied || (!data && user.role !== 'admin' && !user.canViewAll)) {
    return (
      <div>
        <PageHeader title="All Leads" back="/" />
        {denied ? (
          <EmptyState icon="lock" title="You are not authorised to view other staff's leads" text="Contact admin for permission." />
        ) : error ? (
          <p className="card p-6 text-center font-semibold text-bad">{error}</p>
        ) : (
          <LeadListSkeleton />
        )}
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="All Leads"
        subtitle={data ? `${data.total} lead${data.total === 1 ? '' : 's'}${hasFilters ? ' match' : ' from the whole team'}` : ' '}
        back="/"
        actions={
          <>
            {user.role === 'admin' && (
              <>
                <ExportSheet scope="all" total={loading || error ? 0 : data?.total}
                  filters={{ ...Object.fromEntries(FILTER_KEYS.filter((k) => params.get(k)).map((k) => [k, params.get(k)])), ...(staff && staffName && { staffName }) }} />
                <Link to="/admin/bin" className="icon-btn bg-surface ring-1 ring-line" aria-label="Bin: deleted leads" title="Bin">
                  <Icon name="trash" className="h-[1.125rem] w-[1.125rem]" />
                </Link>
              </>
            )}
          </>
        }
      />

      <div className="sticky top-[calc(var(--safe-top)+3.25rem)] z-20 -mx-4 mb-4 space-y-3 bg-bg/85 px-4 pt-1 pb-3 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:backdrop-blur-none">
        <div className="flex gap-2.5">
          <div className="flex-1"><SearchField value={searchText} onChange={setSearchText} label="Search all leads" /></div>
          <button onClick={() => setSheet(true)} className="btn-plain relative h-12 min-h-0 w-12 px-0 sm:w-auto sm:px-5" aria-label="Filters">
            <Icon name="filter" />
            {extraCount > 0 && <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-[0.6875rem] font-semibold text-navy">{extraCount}</span>}
          </button>
        </div>

        {/* Quick area picker: the busiest areas, one tap to filter */}
        {areas.length > 1 && !area && (
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" aria-label="Filter by area">
            <span className="flex shrink-0 items-center gap-1.5 pr-1 t-overline text-muted"><Icon name="map" className="h-3.5 w-3.5" /> Area</span>
            {areas.slice(0, 10).map(areaChip)}
            {areas.length > 10 && <button className="chip shrink-0" onClick={() => setSheet(true)}>All {areas.length} areas…</button>}
          </div>
        )}

        {/* Active filters as removable chips */}
        {(staff || status || area || from || to) && (
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            {staff && <button className="chip" aria-pressed="true" onClick={() => update({ staff: '' })}>{staffName || 'Staff'} <Icon name="x" className="h-3.5 w-3.5" /></button>}
            {area && <button className="chip" aria-pressed="true" onClick={() => update({ area: '' })}><Icon name="pin" className="h-3.5 w-3.5" /> {areaLabel(area)} <Icon name="x" className="h-3.5 w-3.5" /></button>}
            {status && <button className="chip" aria-pressed="true" onClick={() => update({ status: '' })}>{status} <Icon name="x" className="h-3.5 w-3.5" /></button>}
            {(from || to) && <button className="chip" aria-pressed="true" onClick={() => update({ from: '', to: '' })}>{from ? shortDate(from) : '…'} – {to ? shortDate(to) : 'today'} <Icon name="x" className="h-3.5 w-3.5" /></button>}
            <button className="chip" onClick={clear}>Clear all</button>
          </div>
        )}
      </div>

      <div>
          {error && <p className="card p-6 text-center font-semibold text-bad">{error}</p>}
          {loading && !data && <LeadListSkeleton />}
          {data && data.items.length === 0 && (
            <EmptyState
              icon={hasFilters ? 'search' : 'stack'}
              title={hasFilters ? 'No leads match these filters' : 'No leads yet'}
              text={hasFilters ? 'Try removing a filter.' : 'Leads collected by the team will show up here.'}
            >
              {hasFilters && <button onClick={clear} className="btn-soft mt-5">Clear filters</button>}
            </EmptyState>
          )}
          {data && data.items.length > 0 && (
            <div className={`transition-opacity duration-200 ${loading ? 'opacity-50' : ''}`}>
              <LeadTable leads={data.items} showStaff startAt={serialStart(data.page)} />
              <Pagination page={data.page} pages={data.pages} total={data.total} onChange={(p) => update({ page: String(p) })} />
            </div>
          )}
      </div>

      <Sheet
        open={sheet}
        onClose={() => setSheet(false)}
        title="Filters"
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <button className="btn-plain" onClick={clear} disabled={!hasFilters}>Clear all</button>
            <button className="btn-primary" onClick={() => setSheet(false)}>Show {data ? data.total : ''} leads</button>
          </div>
        }
      >
        {filterControls}
      </Sheet>
    </div>
  )
}
