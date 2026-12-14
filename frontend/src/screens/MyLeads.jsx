'use client'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from '@/lib/router'
import toast from 'react-hot-toast'
import { api, STATUSES } from '@/lib/api'
import { isPicked } from '@/lib/statuses'
import { deleteLead } from '@/lib/deleteLead'
import { namedFirst } from '@/lib/areaCache'
import useLeads from '@/hooks/useLeads'
import LeadTable from '@/components/LeadTable'
import { serialStart } from '@/lib/paging'
import ExportSheet from '@/components/ExportSheet'
import Pagination from '@/components/Pagination'
import PageHeader from '@/components/PageHeader'
import ConfirmDialog from '@/components/ConfirmDialog'
import SearchField from '@/components/SearchField'
import EmptyState from '@/components/EmptyState'
import { LeadListSkeleton } from '@/components/Skeleton'
import Icon from '@/components/Icon'

export default function MyLeads() {
  const [params, setParams] = useSearchParams()
  const page = Number(params.get('page')) || 1
  const search = params.get('search') || ''
  const status = params.get('status') || ''
  const area = params.get('area') || ''
  const [searchText, setSearchText] = useState(search)

  const query = new URLSearchParams({ page: String(page) })
  if (search) query.set('search', search)
  if (status) query.set('status', status)
  if (area) query.set('area', area)
  const { data, error, loading, reload } = useLeads(`/leads/mine?${query}`)

  const update = (changes) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    if (!('page' in changes)) next.delete('page')
    setParams(next, { replace: true })
  }

  // Search as you type, after a short pause. Kept in the address so "back" keeps it.
  useEffect(() => {
    const t = setTimeout(() => {
      if (searchText.trim() !== search) update({ search: searchText.trim() })
    }, 350)
    return () => clearTimeout(t)
  }, [searchText]) // eslint-disable-line react-hooks/exhaustive-deps

  const [toDelete, setToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  async function confirmDelete() {
    setDeleting(true)
    try {
      await deleteLead(toDelete, { onRestored: reload })
      setToDelete(null)
      if (data.items.length === 1 && page > 1) update({ page: String(page - 1) })
      else reload()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setDeleting(false)
    }
  }

  // Area chips only when this person has leads in more than one area.
  const [areas, setAreas] = useState([])
  useEffect(() => {
    api('/leads/areas?mine=1').then((d) => setAreas(namedFirst(d.areas))).catch(() => {})
  }, [data?.total])
  const showAreas = areas.length > 1

  const filtered = Boolean(search || status || area)

  return (
    <div>
      <PageHeader
        title="My Leads"
        subtitle={data ? `${data.total} lead${data.total === 1 ? '' : 's'} ${filtered ? 'found' : 'collected'}` : ' '}
        back="/"
        actions={
          <>
            <ExportSheet scope="mine" total={loading || error ? 0 : data?.total}
              filters={{ ...(search && { search }), ...(status && { status }), ...(area && { area }) }} />
            <Link to="/leads/new" className="icon-btn bg-surface ring-1 ring-line" aria-label="New lead">
              <Icon name="plus" className="h-5 w-5" />
            </Link>
          </>
        }
      />

      <div className="sticky top-[calc(var(--safe-top)+3.25rem)] z-20 -mx-4 mb-4 space-y-3 bg-bg/85 px-4 pt-1 pb-3 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:-mx-12 lg:px-12">
        <SearchField value={searchText} onChange={setSearchText} label="Search my leads" />
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <button className="chip" aria-pressed={!status} onClick={() => update({ status: '' })}>All</button>
          {STATUSES.map((s) => (
            <button key={s} className="chip" aria-pressed={isPicked(status, s)} onClick={() => update({ status: status === s ? '' : s })}>{s}</button>
          ))}
        </div>
        {showAreas && (
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" aria-label="Filter by area">
            <span className="flex shrink-0 items-center gap-1.5 pr-1 t-overline text-muted"><Icon name="map" className="h-3.5 w-3.5" /> Area</span>
            {areas.map((a) => {
              const key = a.area || '__none'
              return (
                <button key={key} className="chip shrink-0" aria-pressed={area === key} onClick={() => update({ area: area === key ? '' : key })}>
                  {a.area || 'No area'} <span className="text-faint">{a.count}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {error && <p className="card p-6 text-center font-semibold text-bad">{error}</p>}
      {loading && !data && <LeadListSkeleton />}
      {data && data.items.length === 0 && filtered && (
        <EmptyState title="No matching leads" text="Try a different name, number, status or area." />
      )}
      {data && data.items.length === 0 && !filtered && (
        <EmptyState icon="sparkle" title="No leads yet" text="Record your first site visit and it will appear here.">
          <Link to="/leads/new" className="btn-primary mt-5">Create your first lead</Link>
        </EmptyState>
      )}
      {data && data.items.length > 0 && (
        <div className={`transition-opacity duration-200 ${loading ? 'opacity-50' : ''}`}>
          <LeadTable leads={data.items} onDelete={setToDelete} startAt={serialStart(data.page)} />
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={(p) => update({ page: String(p) })} />
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete this lead?"
        message={toDelete ? `The lead for ${toDelete.ownerName} moves to the Bin. The admin can restore it for 30 days.` : ''}
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  )
}
