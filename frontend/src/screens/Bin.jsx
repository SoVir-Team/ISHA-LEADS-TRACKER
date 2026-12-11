'use client'
import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { api, haptic, initials, relativeDate } from '@/lib/api'
import PageHeader from '@/components/PageHeader'
import ConfirmDialog from '@/components/ConfirmDialog'
import EmptyState from '@/components/EmptyState'
import StatusBadge from '@/components/StatusBadge'
import { LeadListSkeleton } from '@/components/Skeleton'
import Icon from '@/components/Icon'

const BIN_DAYS = 30
const DAY = 24 * 60 * 60 * 1000

function daysLeft(deletedAt, now) {
  return Math.max(0, BIN_DAYS - Math.floor((now - new Date(deletedAt)) / DAY))
}

// Admin: deleted leads. Restore them, or delete them for good. Emptied automatically after 30 days.
export default function Bin() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [forever, setForever] = useState(null)
  const [now] = useState(() => Date.now())

  const load = useCallback(() => {
    api('/leads/bin').then((d) => setItems(d.items)).catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])

  const drop = (id) => setItems((list) => list.filter((l) => l._id !== id))

  async function restore(lead) {
    setBusyId(lead._id)
    try {
      await api(`/leads/${lead._id}/restore`, { method: 'POST' })
      haptic(15)
      toast.success(`${lead.ownerName} restored`)
      drop(lead._id)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId(null)
    }
  }

  async function deleteForever() {
    setBusyId(forever._id)
    try {
      await api(`/leads/${forever._id}/permanent`, { method: 'DELETE' })
      haptic(20)
      toast.success('Deleted for good')
      drop(forever._id)
      setForever(null)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Bin"
        subtitle={items ? `${items.length} deleted lead${items.length === 1 ? '' : 's'} · kept for ${BIN_DAYS} days` : ' '}
        back="/admin/leads"
      />

      {error && <p className="card p-6 text-center font-semibold text-bad">{error}</p>}
      {!items && !error && <LeadListSkeleton />}
      {items?.length === 0 && (
        <EmptyState icon="trash" title="The Bin is empty" text={`Deleted leads stay here for ${BIN_DAYS} days, so you can restore them.`} />
      )}

      {items?.length > 0 && (
        <ul className="group-list animate-rise">
          {items.map((l) => {
            const left = daysLeft(l.deletedAt, now)
            return (
              <li key={l._id} className="flex flex-wrap items-center gap-x-3.5 gap-y-3 px-4 py-4 sm:px-5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-2 font-[family-name:var(--font-display)] text-muted ring-1 ring-line">
                  {initials(l.ownerName)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate t-headline">{l.ownerName}</span>
                    <span className="hidden shrink-0 sm:inline-flex"><StatusBadge status={l.status} /></span>
                  </div>
                  <div className="truncate text-sm text-muted">
                    {l.area ? `${l.area} · ` : ''}{l.phone} · added by {l.createdBy?.name || 'Unknown'}
                  </div>
                  <div className="mt-0.5 truncate t-caption text-faint">
                    Deleted by {l.deletedBy?.name || 'Unknown'} · {relativeDate(l.deletedAt)} ·{' '}
                    <span className={left <= 3 ? 'font-semibold text-bad' : ''}>{left === 0 ? 'removed today' : `${left} day${left === 1 ? '' : 's'} left`}</span>
                  </div>
                </div>
                <div className="ml-[3.875rem] flex flex-1 basis-full gap-2 sm:ml-0 sm:flex-none sm:basis-auto">
                  <button className="btn-soft h-9 min-h-0 flex-1 px-3.5 text-sm sm:flex-none" disabled={busyId === l._id} onClick={() => restore(l)}>
                    <Icon name="undo" className="h-4 w-4" /> Restore
                  </button>
                  <button className="btn-plain h-9 min-h-0 flex-1 px-3.5 text-sm text-bad sm:flex-none" disabled={busyId === l._id} onClick={() => setForever(l)} aria-label={`Delete ${l.ownerName} for good`}>
                    <Icon name="trash" className="h-4 w-4" /> Delete
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(forever)}
        title="Delete for good?"
        message={forever ? `The lead for ${forever.ownerName} and its photos will be removed permanently. This can't be undone.` : ''}
        confirmLabel="Delete for good"
        busy={Boolean(forever) && busyId === forever._id}
        onConfirm={deleteForever}
        onCancel={() => setForever(null)}
      />
    </div>
  )
}
