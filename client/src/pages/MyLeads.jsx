import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'
import useLeads from '../hooks/useLeads'
import LeadTable from '../components/LeadTable'
import Pagination from '../components/Pagination'
import PageHeader from '../components/PageHeader'
import ConfirmDialog from '../components/ConfirmDialog'
import Spinner from '../components/Spinner'
import Icon from '../components/Icon'

export default function MyLeads() {
  const { user } = useAuth()
  const isAdmin = user.role === 'admin'
  const [params, setParams] = useSearchParams()
  const page = Number(params.get('page')) || 1
  const { data, error, loading, reload } = useLeads(`/leads/mine?page=${page}`)
  const [toDelete, setToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  async function confirmDelete() {
    setDeleting(true)
    try {
      await api(`/leads/${toDelete._id}`, { method: 'DELETE' })
      toast.success('Lead deleted')
      setToDelete(null)
      if (data.items.length === 1 && page > 1) setParams({ page: String(page - 1) })
      else reload()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="My Leads"
        subtitle={data ? `${data.total} lead${data.total === 1 ? '' : 's'} collected` : ' '}
        back="/"
        action={
          <Link to="/leads/new" className="btn-primary px-4 py-2.5 text-sm">
            <Icon name="plus" className="h-4 w-4" /> New
          </Link>
        }
      />

      {error && <p className="card p-6 text-center font-semibold text-rose-600">{error}</p>}
      {loading && !data && <Spinner />}
      {data && data.items.length === 0 && (
        <div className="card p-10 text-center">
          <p className="font-semibold text-slate-600">No leads yet</p>
          <Link to="/leads/new" className="btn-primary mt-4">Create your first lead</Link>
        </div>
      )}
      {data && data.items.length > 0 && (
        <div className={loading ? 'opacity-60 transition-opacity' : ''}>
          <LeadTable leads={data.items} onDelete={isAdmin ? setToDelete : undefined} />
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={(p) => setParams({ page: String(p) })} />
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
