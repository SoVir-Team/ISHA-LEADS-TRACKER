'use client'
import { useEffect, useState } from 'react'
import { api, formatDate } from '@/lib/api'
import { describeFilters } from '@/lib/exportData'
import PageHeader from '@/components/PageHeader'
import Pagination from '@/components/Pagination'
import EmptyState from '@/components/EmptyState'
import { LeadListSkeleton } from '@/components/Skeleton'

// Admin only: who took lead data out of the app, and when.
export default function ExportHistory() {
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setError('')
    api(`/exports?page=${page}`)
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(e.message))
    return () => { cancelled = true }
  }, [page])

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Export history" subtitle="Who downloaded lead details, kept for a year" back="/account" />
      {error && <p className="card p-6 text-center font-semibold text-bad">{error}</p>}
      {!data && !error && <LeadListSkeleton />}
      {data && data.items.length === 0 && (
        <EmptyState icon="download" title="No exports yet" text="Excel and PDF exports by the team will show up here." />
      )}
      {data && data.items.length > 0 && (
        <>
          <ul className="group-list">
            {data.items.map((x) => (
              <li key={x._id} className="px-4 py-3.5 sm:px-5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate t-headline">{x.userName}</span>
                  <span className="shrink-0 t-caption text-faint">{formatDate(x.createdAt, true)}</span>
                </div>
                <div className="text-sm text-muted">
                  {x.count} lead{x.count === 1 ? '' : 's'} · {x.format === 'pdf' ? 'PDF' : 'Excel'} · {x.scope === 'mine' ? 'My Leads' : 'All Leads'}
                </div>
                <div className="break-words t-caption text-faint">{describeFilters(x.filters || {})}</div>
              </li>
            ))}
          </ul>
          <Pagination page={data.page} pages={data.pages} total={data.total} noun="export" onChange={setPage} />
        </>
      )}
    </div>
  )
}
