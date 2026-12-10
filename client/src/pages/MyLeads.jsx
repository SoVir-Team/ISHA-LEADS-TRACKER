import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { api, haptic, STATUSES } from '../api'
import { useAuth } from '../context/AuthContext'
import useLeads from '../hooks/useLeads'
import LeadTable from '../components/LeadTable'
import Pagination from '../components/Pagination'
import PageHeader from '../components/PageHeader'
import ConfirmDialog from '../components/ConfirmDialog'
import SearchField from '../components/SearchField'
import EmptyState from '../components/EmptyState'
import { LeadListSkeleton } from '../components/Skeleton'
import Icon from '../components/Icon'

export default function MyLeads() {
  const { user } = useAuth()
  const isAdmin = user.role === 'admin'
  const [params, setParams] = useSearchParams()
  const page = Number(params.get('page')) || 1
  const search = params.get('search') || ''
  const status = params.get('status') || ''
  const [searchText, setSearchText] = useState(search)

  const query = new URLSearchParams({ page: String(page) })
  if (search) query.set('search', search)
  if (status) query.set('status', status)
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
      await api(`/leads/${toDelete._id}`, { method: 'DELETE' })
      haptic(20)
      toast.success('Lead deleted')
      setToDelete(null)
      if (data.items.length === 1 && page > 1) update({ page: String(page - 1) })
      else reload()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setDeleting(false)
    }
  }

  const filtered = Boolean(search || status)

  return (
    <div>
      <PageHeader
        title="My Leads"
        subtitle={data ? `${data.total} lead${data.total === 1 ? '' : 's'} ${filtered ? 'found' : 'collected'}` : ' '}
        back="/"
        actions={
          <Link to="/leads/new" viewTransition className="icon-btn bg-accent-soft" aria-label="New lead">
            <Icon name="plus" className="h-5 w-5" strokeWidth={2.5} />
          </Link>
        }
      />

      <div className="sticky top-[calc(var(--safe-top)+3.25rem)] z-20 -mx-4 mb-4 space-y-3 bg-bg/85 px-4 pt-1 pb-3 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
        <SearchField value={searchText} onChange={setSearchText} label="Search my leads" />
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <button className="chip" aria-pressed={!status} onClick={() => update({ status: '' })}>All</button>
          {STATUSES.map((s) => (
            <button key={s} className="chip" aria-pressed={status === s} onClick={() => update({ status: status === s ? '' : s })}>{s}</button>
          ))}
        </div>
      </div>

      {error && <p className="card p-6 text-center font-semibold text-bad">{error}</p>}
      {loading && !data && <LeadListSkeleton />}
      {data && data.items.length === 0 && filtered && (
        <EmptyState title="No matching leads" text="Try a different name, number or status." />
      )}
      {data && data.items.length === 0 && !filtered && (
        <EmptyState icon="sparkle" title="No leads yet" text="Record your first site visit and it will appear here.">
          <Link to="/leads/new" viewTransition className="btn-primary mt-5">Create your first lead</Link>
        </EmptyState>
      )}
      {data && data.items.length > 0 && (
        <div className={`transition-opacity duration-200 ${loading ? 'opacity-50' : ''}`}>
          <LeadTable leads={data.items} onDelete={isAdmin ? setToDelete : undefined} />
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={(p) => update({ page: String(p) })} />
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete this lead?"
        message={toDelete ? `The lead for ${toDelete.ownerName} and its photos will be permanently deleted.` : ''}
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  )
}
