import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { api, formatDate, initials, photoUrl } from '../api'
import PageHeader from '../components/PageHeader'
import StatusBadge from '../components/StatusBadge'
import ConfirmDialog from '../components/ConfirmDialog'
import { Block } from '../components/Skeleton'
import Icon from '../components/Icon'
import { deleteLead } from '../lib/deleteLead'

// Swipeable photos with dots (native scroll-snap = smooth momentum on every device).
function Carousel({ photos, onOpen }) {
  const track = useRef(null)
  const [index, setIndex] = useState(0)
  const onScroll = () => {
    const el = track.current
    if (el) setIndex(Math.round(el.scrollLeft / el.clientWidth))
  }
  const go = (i) => track.current?.scrollTo({ left: i * track.current.clientWidth, behavior: 'smooth' })

  return (
    <div className="group relative overflow-hidden rounded-[1.75rem] bg-surface-2 shadow-[var(--shadow-md)]">
      <div ref={track} onScroll={onScroll} className="no-scrollbar flex aspect-[4/3] snap-x snap-mandatory overflow-x-auto sm:aspect-[16/9]">
        {photos.map((p, i) => (
          <button key={p.publicId} onClick={() => onOpen(i)} className="h-full w-full shrink-0 snap-center" aria-label={`Open photo ${i + 1}`}>
            <img src={photoUrl(p.url, 1200)} alt={`Site photo ${i + 1}`} className="h-full w-full object-cover" loading={i ? 'lazy' : 'eager'} decoding="async" />
          </button>
        ))}
      </div>
      {photos.length > 1 && (
        <>
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
            <div className="flex gap-1.5 rounded-full bg-black/35 px-2.5 py-1.5 backdrop-blur-md">
              {photos.map((p, i) => (
                <span key={p.publicId} className={`h-1.5 rounded-full bg-white transition-all duration-300 ${i === index ? 'w-4' : 'w-1.5 opacity-50'}`} />
              ))}
            </div>
          </div>
          {index > 0 && (
            <button onClick={() => go(index - 1)} className="icon-btn absolute top-1/2 left-3 hidden -translate-y-1/2 bg-black/35 text-white backdrop-blur-md group-hover:flex" aria-label="Previous photo">
              <Icon name="back" />
            </button>
          )}
          {index < photos.length - 1 && (
            <button onClick={() => go(index + 1)} className="icon-btn absolute top-1/2 right-3 hidden -translate-y-1/2 bg-black/35 text-white backdrop-blur-md group-hover:flex" aria-label="Next photo">
              <Icon name="chevronRight" />
            </button>
          )}
        </>
      )}
      <span className="pointer-events-none absolute top-3 right-3 rounded-full bg-black/35 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-md">
        {index + 1}/{photos.length}
      </span>
    </div>
  )
}

// Full-screen photo viewer: swipe between photos, pinch to zoom, Esc / ✕ to close.
function Viewer({ photos, start, onClose }) {
  const track = useRef(null)
  const [index, setIndex] = useState(start)
  useEffect(() => {
    const el = track.current
    if (el) el.scrollLeft = start * el.clientWidth
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') el?.scrollBy({ left: el.clientWidth, behavior: 'smooth' })
      if (e.key === 'ArrowLeft') el?.scrollBy({ left: -el.clientWidth, behavior: 'smooth' })
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [start]) // eslint-disable-line react-hooks/exhaustive-deps -- run once per opening

  return createPortal(
    <div className="fixed inset-0 z-[80] flex flex-col bg-black animate-fade" role="dialog" aria-modal="true" aria-label="Photos">
      <div className="flex items-center justify-between px-3 pt-[calc(var(--safe-top)+0.5rem)] pb-2 text-white">
        <span className="pl-2 text-sm font-semibold tabular-nums">{index + 1} of {photos.length}</span>
        <button onClick={onClose} className="icon-btn bg-white/15 text-white hover:bg-white/25" aria-label="Close" autoFocus>
          <Icon name="x" strokeWidth={2.5} />
        </button>
      </div>
      <div
        ref={track}
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="no-scrollbar flex flex-1 snap-x snap-mandatory overflow-x-auto"
        style={{ touchAction: 'pan-x pinch-zoom' }}
      >
        {photos.map((p, i) => (
          <div key={p.publicId} className="flex h-full w-full shrink-0 snap-center items-center justify-center p-2">
            <img src={photoUrl(p.url, 2000)} alt={`Site photo ${i + 1}`} className="max-h-full max-w-full object-contain" decoding="async" />
          </div>
        ))}
      </div>
      <div className="pb-[max(1rem,var(--safe-bottom))]" />
    </div>,
    document.body,
  )
}

function Action({ href, onClick, icon, label, tone = 'bg-accent-soft text-accent', external }) {
  const cls = 'pressable flex flex-col items-center gap-1.5 rounded-2xl py-3 text-xs font-semibold text-muted'
  const inner = (
    <>
      <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${tone}`}>
        <Icon name={icon} className="h-[1.375rem] w-[1.375rem]" strokeWidth={2.2} />
      </span>
      {label}
    </>
  )
  return href ? (
    <a href={href} className={cls} {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}>{inner}</a>
  ) : (
    <button onClick={onClick} className={cls}>{inner}</button>
  )
}

function Row({ label, children, icon }) {
  return (
    <div className="flex gap-3.5 px-4 py-3.5">
      <Icon name={icon} className="mt-0.5 h-5 w-5 shrink-0 text-faint" />
      <div className="min-w-0 flex-1">
        <div className="t-caption font-semibold text-faint">{label}</div>
        <div className="mt-0.5 break-words whitespace-pre-line">{children}</div>
      </div>
    </div>
  )
}

export default function LeadDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [state, setState] = useState(null) // { lead, canEdit, canDelete }
  const [error, setError] = useState('')
  const [viewer, setViewer] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    api(`/leads/${id}`).then(setState).catch((e) => setError(e.message))
  }, [id])

  async function remove() {
    setDeleting(true)
    try {
      await deleteLead(state.lead, { onRestored: () => navigate(`/leads/${id}`, { viewTransition: true }) })
      // Back to where the lead was opened from (My Leads, All Leads, Home…).
      if (window.history.state?.idx > 0) navigate(-1)
      else navigate('/leads/mine', { replace: true })
    } catch (err) {
      toast.error(err.message)
      setDeleting(false)
    }
  }

  if (error) return (<><PageHeader title="Lead" back="/leads/mine" /><p className="card p-6 text-center font-semibold text-bad">{error}</p></>)
  if (!state) {
    return (
      <div className="pt-[calc(var(--safe-top)+4rem)]">
        <Block className="h-9 w-2/3" />
        <Block className="mt-3 h-5 w-1/3" />
        <Block className="mt-6 aspect-[4/3] w-full rounded-[1.75rem] sm:aspect-[16/9]" />
        <Block className="mt-5 h-40 w-full rounded-[1.25rem]" />
      </div>
    )
  }

  const { lead, canEdit, canDelete } = state
  const photos = lead.photos || []
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lead.address)}`

  async function share() {
    const text = `${lead.ownerName}\n${lead.phone}\n${lead.address}\nStatus: ${lead.status}${lead.remarks ? `\n${lead.remarks}` : ''}`
    try {
      if (navigator.share) await navigator.share({ title: `Lead: ${lead.ownerName}`, text })
      else { await navigator.clipboard.writeText(text); toast.success('Lead details copied') }
    } catch { /* share sheet closed */ }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={lead.ownerName}
        back="/leads/mine"
        actions={canEdit && (
          <Link to={`/leads/${id}/edit`} viewTransition className="icon-btn bg-accent-soft" aria-label="Edit lead">
            <Icon name="edit" className="h-[1.125rem] w-[1.125rem]" />
          </Link>
        )}
      >
        <StatusBadge status={lead.status} className="mb-1.5 shrink-0" />
      </PageHeader>

      <p className="-mt-3 mb-5 text-[0.9375rem] text-muted">
        Added {formatDate(lead.createdAt, true)} by <span className="font-semibold text-fg">{lead.createdBy?.name || 'Unknown'}</span>
      </p>

      {photos.length > 0 ? (
        <Carousel photos={photos} onOpen={setViewer} />
      ) : (
        <div className="flex aspect-[16/7] flex-col items-center justify-center rounded-[1.75rem] bg-gradient-to-br from-accent-soft to-gold-soft">
          <span className="font-[family-name:var(--font-display)] text-5xl font-extrabold text-accent/70">{initials(lead.ownerName)}</span>
          <span className="mt-2 t-caption text-muted">No photos added</span>
        </div>
      )}

      <div className="card mt-4 grid grid-cols-4 px-2">
        <Action href={`tel:+91${lead.phone}`} icon="phone" label="Call" />
        <Action href={`https://wa.me/91${lead.phone}`} external icon="whatsapp" label="WhatsApp" tone="bg-ok-soft text-ok" />
        <Action href={maps} external icon="map" label="Map" tone="bg-warn-soft text-warn" />
        <Action onClick={share} icon="share" label="Share" tone="bg-gold-soft text-gold-strong" />
      </div>

      <h2 className="mt-7 mb-2.5 px-1 t-overline text-faint">Details</h2>
      <div className="group-list">
        <Row label="Phone" icon="phone"><span className="font-semibold tabular-nums">{lead.phone}</span></Row>
        <Row label="Area" icon="pin">{lead.area || <span className="text-faint">No area</span>}</Row>
        <Row label="Site address" icon="map">{lead.address}</Row>
        <Row label="Remarks" icon="edit">{lead.remarks || <span className="text-faint">No remarks</span>}</Row>
        {lead.updatedAt && lead.updatedAt !== lead.createdAt && (
          <Row label="Last updated" icon="clock">{formatDate(lead.updatedAt, true)}</Row>
        )}
      </div>

      {(canEdit || canDelete) && (
        <div className="group-list mt-5">
          {canEdit && (
            <Link to={`/leads/${id}/edit`} viewTransition className="flex items-center gap-3.5 px-4 py-3.5 font-semibold text-accent active:bg-surface-2">
              <Icon name="edit" /> Edit lead <Icon name="chevronRight" className="ml-auto h-4 w-4 text-faint" strokeWidth={2.5} />
            </Link>
          )}
          {canDelete && (
            <button onClick={() => setConfirming(true)} className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left font-semibold text-bad active:bg-surface-2">
              <Icon name="trash" /> Delete lead
            </button>
          )}
        </div>
      )}

      {viewer !== null && <Viewer photos={photos} start={viewer} onClose={() => setViewer(null)} />}

      <ConfirmDialog
        open={confirming}
        title="Delete this lead?"
        message={`The lead for ${lead.ownerName} moves to the Bin. The admin can restore it for 30 days.`}
        busy={deleting}
        onConfirm={remove}
        onCancel={() => setConfirming(false)}
      />
    </div>
  )
}
