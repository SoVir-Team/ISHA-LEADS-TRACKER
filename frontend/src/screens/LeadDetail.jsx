'use client'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, canGoBack, editLeadHref, leadHref, noteBack, useNavigate, useSearchParams } from '@/lib/router'
import toast from 'react-hot-toast'
import { api, formatDate, initials, photoUrl } from '@/lib/api'
import PageHeader from '@/components/PageHeader'
import StatusBadge from '@/components/StatusBadge'
import ConfirmDialog from '@/components/ConfirmDialog'
import ReminderSheet from '@/components/ReminderSheet'
import WhatsAppSheet from '@/components/WhatsAppSheet'
import { Block } from '@/components/Skeleton'
import Icon from '@/components/Icon'
import { deleteLead } from '@/lib/deleteLead'
import { mapsHref } from '@/lib/location'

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
    <div className="group relative overflow-hidden rounded-[1.375rem] bg-surface-2 shadow-[var(--shadow-md)] ring-1 ring-line">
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
          <Icon name="x" weight="regular" />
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

// Quick actions: quiet ivory circles with fine line icons; the first (Call) is the filled primary.
function Action({ href, onClick, icon, label, primary, external }) {
  const cls = 'pressable flex flex-col items-center gap-2 rounded-2xl py-4 text-[0.75rem] font-medium tracking-[0.01em] text-muted'
  const inner = (
    <>
      <span className={`flex h-12 w-12 items-center justify-center rounded-full ${primary ? 'bg-navy text-champagne' : 'bg-surface-2 text-fg ring-1 ring-line'}`}>
        <Icon name={icon} className="h-[1.375rem] w-[1.375rem]" weight={primary ? 'regular' : 'light'} />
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
    <div className="flex gap-4 px-4 py-4 sm:px-5">
      <Icon name={icon} className="mt-0.5 h-5 w-5 shrink-0 text-gold-strong" />
      <div className="min-w-0 flex-1">
        <div className="t-overline text-faint">{label}</div>
        <div className="mt-1.5 break-words whitespace-pre-line">{children}</div>
      </div>
    </div>
  )
}

export default function LeadDetail() {
  const [params] = useSearchParams()
  const id = params.get('id')
  const navigate = useNavigate()
  const [state, setState] = useState(null) // { lead, canEdit, canDelete }
  const [error, setError] = useState('')
  const [viewer, setViewer] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [reminding, setReminding] = useState(false)
  const [messaging, setMessaging] = useState(null) // null, or { manage } while the WhatsApp panel is open

  useEffect(() => {
    api(`/leads/${id}`).then(setState).catch((e) => setError(e.message))
  }, [id])

  async function remove() {
    setDeleting(true)
    try {
      await deleteLead(state.lead, { onRestored: () => navigate(leadHref(id)) })
      // Back to where the lead was opened from (My Leads, All Leads, Home…).
      if (canGoBack()) { noteBack(); navigate(-1) }
      else navigate('/leads/mine', { replace: true })
    } catch (err) {
      toast.error(err.message)
      setDeleting(false)
    }
  }

  if (error) return (<><PageHeader title="Lead" back="/leads/mine" /><p className="card p-6 text-center font-medium text-bad">{error}</p></>)
  if (!state) {
    return (
      <div className="pt-[calc(var(--safe-top)+4rem)]">
        <Block className="h-9 w-2/3" />
        <Block className="mt-3 h-5 w-1/3" />
        <Block className="mt-6 aspect-[4/3] w-full rounded-[1.375rem] sm:aspect-[16/9]" />
        <Block className="mt-5 h-40 w-full rounded-[1.25rem]" />
      </div>
    )
  }

  const { lead, canEdit, canDelete } = state
  const photos = lead.photos || []
  const maps = mapsHref(lead)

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
          <Link to={editLeadHref(id)} className="icon-btn bg-surface ring-1 ring-line" aria-label="Edit lead">
            <Icon name="edit" className="h-5 w-5" />
          </Link>
        )}
      >
        <StatusBadge status={lead.status} className="mb-1.5 shrink-0" />
      </PageHeader>

      <div className="-mt-4 mb-6 text-[0.9375rem] text-muted lg:-mt-6">
        <p>Added {formatDate(lead.createdAt, true)} by <span className="font-medium text-fg">{lead.createdBy?.name || 'Unknown'}</span></p>
        {lead.updatedBy && (
          <p>Last edited {formatDate(lead.updatedAt, true)} by <span className="font-medium text-fg">{lead.updatedBy?.name || 'Unknown'}</span></p>
        )}
      </div>

      {photos.length > 0 ? (
        <Carousel photos={photos} onOpen={setViewer} />
      ) : (
        <div className="relative isolate flex aspect-[16/7] flex-col items-center justify-center overflow-hidden rounded-[1.375rem] bg-navy text-ivory">
          <div aria-hidden="true" className="absolute -right-16 -bottom-24 -z-10 h-64 w-64 rounded-full border border-[#c9a96c]/20" />
          <span className="flex h-20 w-20 items-center justify-center rounded-full font-[family-name:var(--font-display)] text-3xl text-champagne ring-1 ring-[#c9a96c]/50">{initials(lead.ownerName)}</span>
          <span className="mt-3 t-caption text-ivory/50">No photos added</span>
        </div>
      )}

      <div className="card mt-4 grid grid-cols-4 px-2">
        <Action href={`tel:+91${lead.phone}`} icon="phone" label="Call" primary />
        <Action onClick={() => setMessaging({ manage: false })} icon="whatsapp" label="WhatsApp" />
        <Action href={maps} external icon="map" label="Map" />
        <Action onClick={share} icon="share" label="Share" />
      </div>

      {!lead.deletedAt && (
        <div className="group-list mt-4">
          <button onClick={() => setReminding(true)} className="row-hover flex w-full items-center gap-4 px-4 py-4 text-left font-medium active:bg-surface-2 sm:px-5">
            <Icon name="bell" className="h-5 w-5 text-gold-strong" /> Remind me <Icon name="chevronRight" className="ml-auto h-4 w-4 text-faint" />
          </button>
          <button onClick={() => setMessaging({ manage: true })} className="row-hover flex w-full items-center gap-4 px-4 py-4 text-left font-medium active:bg-surface-2 sm:px-5">
            <Icon name="whatsapp" className="h-5 w-5 text-gold-strong" /> Saved WhatsApp messages <Icon name="chevronRight" className="ml-auto h-4 w-4 text-faint" />
          </button>
        </div>
      )}

      <h2 className="mt-9 mb-3 px-1 t-overline text-muted">Details</h2>
      <div className="group-list">
        <Row label="Phone" icon="phone"><span className="font-medium tabular-nums">{lead.phone}</span></Row>
        <Row label="Area" icon="pin">{lead.area || <span className="text-faint">No area</span>}</Row>
        <Row label="Site address" icon="map">{lead.address}</Row>
        <Row label="Remarks" icon="note">{lead.remarks || <span className="text-faint">No remarks</span>}</Row>
        {/* Older edits have no editor saved, so they show here instead of under the name. */}
        {!lead.updatedBy && lead.updatedAt && lead.updatedAt !== lead.createdAt && (
          <Row label="Last updated" icon="clock">{formatDate(lead.updatedAt, true)}</Row>
        )}
      </div>

      {(canEdit || canDelete) && (
        <div className="group-list mt-5">
          {canEdit && (
            <Link to={editLeadHref(id)} className="row-hover flex items-center gap-4 px-4 py-4 font-medium active:bg-surface-2 sm:px-5">
              <Icon name="edit" className="h-5 w-5 text-gold-strong" /> Edit lead <Icon name="chevronRight" className="ml-auto h-4 w-4 text-faint" />
            </Link>
          )}
          {canDelete && (
            <button onClick={() => setConfirming(true)} className="row-hover flex w-full items-center gap-4 px-4 py-4 text-left font-medium text-bad active:bg-surface-2 sm:px-5">
              <Icon name="trash" className="h-5 w-5" /> Delete lead
            </button>
          )}
        </div>
      )}

      {viewer !== null && <Viewer photos={photos} start={viewer} onClose={() => setViewer(null)} />}

      <ReminderSheet open={reminding} lead={lead} onClose={() => setReminding(false)} />
      <WhatsAppSheet open={Boolean(messaging)} manage={messaging?.manage} lead={lead} onClose={() => setMessaging(null)} />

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
