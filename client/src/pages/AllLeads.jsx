import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, STATUSES } from '../api'
import useLeads from '../hooks/useLeads'
import LeadTable from '../components/LeadTable'
import Pagination from '../components/Pagination'
import PageHeader from '../components/PageHeader'
import Spinner from '../components/Spinner'
import Icon from '../components/Icon'

const FILTER_KEYS = ['search', 'staff', 'status', 'from', 'to']

export default function AllLeads() {
  // Filters live in the URL, so they survive opening a lead and coming back.
  const [params, setParams] = useSearchParams()
  const [staffList, setStaffList] = useState([])
  const [searchText, setSearchText] = useState(params.get('search') || '')

  useEffect(() => {
    api('/users').then((d) => setStaffList(d.users)).catch(() => {})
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

  // Search as you type, after a short pause.
  useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get('search') || '') !== searchText.trim()) update({ search: searchText.trim() })
    }, 400)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText])

  const query = new URLSearchParams()
  for (const k of [...FILTER_KEYS, 'page']) if (params.get(k)) query.set(k, params.get(k))
  const { data, error, loading } = useLeads(`/leads?${query}`)

  const hasFilters = FILTER_KEYS.some((k) => params.get(k))
  const clear = () => { setSearchText(''); setParams({}, { replace: true }) }

  return (
    <div>
      <PageHeader title="All Leads" subtitle={data ? `${data.total} lead${data.total === 1 ? '' : 's'}${hasFilters ? ' match' : ' in total'}` : ' '} back="/" />

      <div className="card mb-4 space-y-3 p-4">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input type="search" className="input pl-11" placeholder="Search name, phone or address"
            value={searchText} onChange={(e) => setSearchText(e.target.value)} aria-label="Search leads" />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <select className="input" value={params.get('staff') || ''} onChange={(e) => update({ staff: e.target.value })} aria-label="Filter by staff">
            <option value="">All staff</option>
            {staffList.map((s) => (
              <option key={s.id} value={s.id}>{s.name}{s.role === 'admin' ? ' (admin)' : ''}{!s.isActive ? ' (inactive)' : ''}</option>
            ))}
          </select>
          <select className="input" value={params.get('status') || ''} onChange={(e) => update({ status: e.target.value })} aria-label="Filter by status">
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-500">From date</span>
            <input type="date" className="input" value={params.get('from') || ''} onChange={(e) => update({ from: e.target.value })} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-500">To date</span>
            <input type="date" className="input" value={params.get('to') || ''} onChange={(e) => update({ to: e.target.value })} />
          </label>
        </div>
        {hasFilters && (
          <button onClick={clear} className="text-sm font-bold text-navy hover:underline">Clear all filters</button>
        )}
      </div>

      {error && <p className="card p-6 text-center font-semibold text-rose-600">{error}</p>}
      {loading && !data && <Spinner />}
      {data && data.items.length === 0 && (
        <div className="card p-10 text-center font-semibold text-slate-500">
          {hasFilters ? 'No leads match these filters' : 'No leads have been collected yet'}
        </div>
      )}
      {data && data.items.length > 0 && (
        <div className={loading ? 'opacity-60 transition-opacity' : ''}>
          <LeadTable leads={data.items} showStaff />
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={(p) => update({ page: String(p) })} />
        </div>
      )}
    </div>
  )
}
