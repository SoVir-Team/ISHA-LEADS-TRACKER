'use client'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from '@/lib/router'
import { api } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import useLeads from '@/hooks/useLeads'
import LeadTable from '@/components/LeadTable'
import { serialStart } from '@/lib/paging'
import ExportSheet from '@/components/ExportSheet'
import Pagination from '@/components/Pagination'
import PageHeader from '@/components/PageHeader'
import SearchField from '@/components/SearchField'
import LeadFilters from '@/components/LeadFilters'
import EmptyState from '@/components/EmptyState'
import { LeadListSkeleton } from '@/components/Skeleton'
import Icon from '@/components/Icon'
import { namedFirst } from '@/lib/areaCache'

const FILTER_KEYS = ['search', 'staff', 'status', 'area', 'from', 'to']

export default function AllLeads() {
  const { user } = useAuth()
  // Filters live in the URL, so they survive opening a lead and coming back.
  const [params, setParams] = useSearchParams()
  const [staffList, setStaffList] = useState([])
  const [searchText, setSearchText] = useState(params.get('search') || '')

  const [areas, setAreas] = useState([])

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
  const clear = () => { setSearchText(''); setParams({}, { replace: true }) }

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
                  filters={{ ...Object.fromEntries(FILTER_KEYS.filter((k) => params.get(k)).map((k) => [k, params.get(k)])), ...(staff && staffName && { staffName }) }} onRange={update} />
                <Link to="/admin/bin" className="icon-btn bg-surface ring-1 ring-line" aria-label="Bin: deleted leads" title="Bin">
                  <Icon name="trash" className="h-[1.125rem] w-[1.125rem]" />
                </Link>
              </>
            )}
          </>
        }
      />

      <div className="sticky top-[calc(var(--safe-top)+3.25rem)] z-20 -mx-4 mb-4 space-y-3 bg-bg/85 px-4 pt-1 pb-3 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:backdrop-blur-none">
        <SearchField value={searchText} onChange={setSearchText} label="Search all leads" />
        <LeadFilters status={status || ''} area={area || ''} from={from || ''} to={to || ''} staff={staff || ''}
          areas={areas} staffList={staffList} update={update} onClear={clear} />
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

    </div>
  )
}
