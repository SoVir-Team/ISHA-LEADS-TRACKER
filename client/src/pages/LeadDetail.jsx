import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { api, formatDate, photoUrl } from '../api'
import PageHeader from '../components/PageHeader'
import StatusBadge from '../components/StatusBadge'
import ConfirmDialog from '../components/ConfirmDialog'
import Spinner from '../components/Spinner'
import Icon from '../components/Icon'

function Field({ label, children }) {
  return (
    <div className="py-3">
      <dt className="text-xs font-bold uppercase tracking-wider text-slate-400">{label}</dt>
      <dd className="mt-1 text-base break-words whitespace-pre-line text-ink">{children}</dd>
    </div>
  )
}

export default function LeadDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [state, setState] = useState(null) // { lead, canEdit, canDelete }
  const [error, setError] = useState('')
  const [viewer, setViewer] = useState(null) // index of the photo shown full-screen
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    api(`/leads/${id}`).then(setState).catch((e) => setError(e.message))
  }, [id])

  async function remove() {
    setDeleting(true)
    try {
      await api(`/leads/${id}`, { method: 'DELETE' })
      toast.success('Lead deleted')
      navigate('/leads/mine', { replace: true })
    } catch (err) {
      toast.error(err.message)
      setDeleting(false)
    }
  }

  if (error) return (<><PageHeader title="Lead" /><p className="card p-6 text-center font-semibold text-rose-600">{error}</p></>)
  if (!state) return <Spinner />

  const { lead, canEdit, canDelete } = state
  const photos = lead.photos || []

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={lead.ownerName} subtitle={`Added ${formatDate(lead.createdAt, true)}`} />

      <div className="card p-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={lead.status} />
          <span className="text-sm text-slate-500">by <span className="font-semibold text-navy">{lead.createdBy?.name || 'Unknown'}</span></span>
        </div>

        <dl className="mt-2 divide-y divide-slate-100">
          <Field label="Owner name">{lead.ownerName}</Field>
          <Field label="Phone">
            <span className="flex flex-wrap items-center gap-3">
              <span className="font-semibold">{lead.phone}</span>
              <a href={`tel:+91${lead.phone}`} className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-3 py-1.5 text-sm font-bold text-white">
                <Icon name="phone" className="h-4 w-4" /> Call
              </a>
              <a href={`https://wa.me/91${lead.phone}`} target="_blank" rel="noreferrer" className="inline-flex items-center rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-bold text-white">
                WhatsApp
              </a>
            </span>
          </Field>
          <Field label="Address">{lead.address}</Field>
          <Field label="Remarks">{lead.remarks || <span className="text-slate-400">No remarks</span>}</Field>
          {lead.updatedAt && lead.updatedAt !== lead.createdAt && (
            <Field label="Last updated">{formatDate(lead.updatedAt, true)}</Field>
          )}
        </dl>
      </div>

      <div className="card mt-4 p-5">
        <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">Photos ({photos.length})</h2>
        {photos.length === 0 ? (
          <p className="text-slate-400">No photos added</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {photos.map((p, i) => (
              <button key={p.publicId} onClick={() => setViewer(i)} className="aspect-square overflow-hidden rounded-xl bg-mist">
                <img src={photoUrl(p.url, 500)} alt={`Site photo ${i + 1}`} loading="lazy" className="h-full w-full object-cover transition hover:scale-105" />
              </button>
            ))}
          </div>
        )}
      </div>

      {(canEdit || canDelete) && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          {canEdit && (
            <Link to={`/leads/${id}/edit`} className={`btn-primary ${canDelete ? '' : 'col-span-2'}`}>
              <Icon name="edit" className="h-4 w-4" /> Edit
            </Link>
          )}
          {canDelete && (
            <button onClick={() => setConfirming(true)} className="btn-outline border-rose-300 text-rose-700 hover:bg-rose-50">
              <Icon name="trash" className="h-4 w-4" /> Delete
            </button>
          )}
        </div>
      )}

      {viewer !== null && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/95" onClick={() => setViewer(null)}>
          <div className="flex items-center justify-between p-3 text-white">
            <span className="text-sm font-semibold">{viewer + 1} / {photos.length}</span>
            <button className="rounded-full p-2 hover:bg-white/10" aria-label="Close"><Icon name="x" className="h-6 w-6" /></button>
          </div>
          <div className="flex flex-1 items-center justify-center p-2">
            <img src={photoUrl(photos[viewer].url, 1600)} alt="" className="max-h-full max-w-full object-contain" />
          </div>
          {photos.length > 1 && (
            <div className="flex justify-center gap-3 p-4" onClick={(e) => e.stopPropagation()}>
              <button className="btn-outline" onClick={() => setViewer((viewer - 1 + photos.length) % photos.length)}>Previous</button>
              <button className="btn-outline" onClick={() => setViewer((viewer + 1) % photos.length)}>Next</button>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirming}
        title="Delete this lead?"
        message={`The lead for ${lead.ownerName} and its photos will be permanently deleted.`}
        busy={deleting}
        onConfirm={remove}
        onCancel={() => setConfirming(false)}
      />
    </div>
  )
}
