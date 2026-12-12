'use client'
import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { api, haptic, STATUSES } from '@/lib/api'
import { BODY_MAX, MAX_TEMPLATES, NAME_TAG, TITLE_MAX, fillName, forLead, whatsappHref } from '@/lib/templates'
import Sheet from './Sheet'
import ConfirmDialog from './ConfirmDialog'
import StatusBadge from './StatusBadge'
import { Block } from './Skeleton'
import Icon from './Icon'

const row = 'row-hover flex w-full items-center gap-3 px-4 py-3.5 text-left active:bg-surface-2'

function LoadProblem({ onRetry }) {
  return (
    <div className="card mb-4 flex items-center gap-3 p-4 text-sm">
      <span className="flex-1 text-muted">Couldn't load your saved messages.</span>
      <button type="button" className="btn-plain h-9 min-h-0 px-3 text-sm" onClick={onRetry}>Retry</button>
    </div>
  )
}

// Pick a message: each one is a real link, so WhatsApp opens straight from the tap.
function Choose({ lead, templates, failed, onRetry, onPick, onAdd, onManage }) {
  const external = { target: '_blank', rel: 'noreferrer', onClick: onPick }
  return (
    <>
      {failed && <LoadProblem onRetry={onRetry} />}
      {!templates && !failed && <Block className="mb-4 h-28 w-full rounded-[1.25rem]" />}
      {templates?.length > 0 && (
        <ul className="group-list mb-4">
          {forLead(templates, lead.status).map((t) => (
            <li key={t._id}>
              <a href={whatsappHref(lead.phone, fillName(t.body, lead.ownerName))} className={row} {...external}>
                <Icon name="whatsapp" className="h-5 w-5 shrink-0 text-ok" />
                <span className="min-w-0 flex-1 truncate font-medium">{t.title}</span>
                {t.suggested && <span className="shrink-0 rounded-full bg-gold-soft px-2.5 py-0.5 text-xs font-medium text-gold-strong">Suggested</span>}
              </a>
            </li>
          ))}
        </ul>
      )}
      {templates?.length === 0 && (
        <div className="card mb-4 p-4 text-sm">
          <p className="text-muted">Save the messages you send often, then pick one here and WhatsApp opens with it ready.</p>
          <button type="button" className="btn-primary mt-3 h-10 min-h-0 px-4 text-sm" onClick={onAdd}>
            <Icon name="plus" className="h-4 w-4" /> Add your first message
          </button>
        </div>
      )}
      <ul className="group-list">
        <li>
          <a href={whatsappHref(lead.phone)} className={row} {...external}>
            <Icon name="edit" className="h-5 w-5 shrink-0 text-muted" />
            <span className="flex-1"><span className="block font-medium">Custom message</span><span className="block t-caption text-muted">Type your own in WhatsApp</span></span>
          </a>
        </li>
        {templates?.length > 0 && (
          <li>
            <button type="button" className={row} onClick={onManage}>
              <Icon name="note" className="h-5 w-5 shrink-0 text-gold-strong" />
              <span className="flex-1 font-medium">Manage messages</span>
              <Icon name="chevronRight" className="h-4 w-4 text-faint" />
            </button>
          </li>
        )}
      </ul>
    </>
  )
}

function Manage({ templates, failed, onRetry, onBack, onEdit, onDelete }) {
  const full = templates?.length >= MAX_TEMPLATES
  return (
    <>
      {onBack && (
        <button type="button" className="mb-3 -ml-1 flex items-center gap-1 text-sm font-medium text-gold-strong" onClick={onBack}>
          <Icon name="back" className="h-4 w-4" /> Back
        </button>
      )}
      {failed && <LoadProblem onRetry={onRetry} />}
      {!templates && !failed && <Block className="mb-4 h-28 w-full rounded-[1.25rem]" />}
      {templates?.length > 0 && (
        <ul className="group-list mb-4">
          {templates.map((t) => (
            <li key={t._id} className="flex items-center">
              <button type="button" className={`${row} min-w-0`} onClick={() => onEdit(t)} aria-label={`Edit ${t.title}`}>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-medium">{t.title}</span>
                    {t.status && <StatusBadge status={t.status} className="shrink-0 text-xs" />}
                  </span>
                  <span className="block truncate t-caption text-muted">{t.body.split('\n')[0]}</span>
                </span>
              </button>
              <button type="button" className="icon-btn mr-2 h-10 w-10 shrink-0 text-bad" onClick={() => onDelete(t)} aria-label={`Delete ${t.title}`}>
                <Icon name="trash" className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {templates?.length === 0 && <p className="mb-4 text-sm text-muted">No saved messages yet.</p>}
      <button type="button" className="btn-primary w-full" onClick={() => onEdit(null)} disabled={!templates || full}>
        <Icon name="plus" className="h-5 w-5" /> Add message
      </button>
      {full && <p className="mt-2 text-center t-caption text-muted">You can save up to {MAX_TEMPLATES}. Delete one to add another.</p>}
    </>
  )
}

function Editor({ draft, setDraft, leadName, saving, onSave, onCancel }) {
  const body = useRef(null)
  const set = (field) => (e) => setDraft((d) => ({ ...d, [field]: e.target.value }))
  // Puts {name} where the cursor is, then leaves the cursor after it.
  function insertName() {
    const el = body.current
    const at = el ? el.selectionStart : draft.body.length
    const end = el ? el.selectionEnd : at
    if (draft.body.length - (end - at) + NAME_TAG.length > BODY_MAX) return
    setDraft((d) => ({ ...d, body: d.body.slice(0, at) + NAME_TAG + d.body.slice(end) }))
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(at + NAME_TAG.length, at + NAME_TAG.length) })
  }
  return (
    <form onSubmit={onSave} className="space-y-4">
      <div>
        <label htmlFor="template-title" className="label">Title</label>
        <input id="template-title" className="input" maxLength={TITLE_MAX} autoComplete="off" data-autofocus={!draft.title || undefined}
          value={draft.title} onChange={set('title')} placeholder="e.g. 1st follow-up" />
        <p className="mt-1 text-right t-caption text-faint">{draft.title.length}/{TITLE_MAX}</p>
      </div>
      <div>
        <label htmlFor="template-body" className="label">Message</label>
        <textarea id="template-body" ref={body} rows={6} maxLength={BODY_MAX} className="input resize-none"
          value={draft.body} onChange={set('body')} placeholder={`Hello ${NAME_TAG}, thank you for your time today…`} />
        <div className="mt-1.5 flex items-start justify-between gap-3">
          <button type="button" className="chip shrink-0" onClick={insertName}><Icon name="plus" className="h-3.5 w-3.5" /> Client's name</button>
          <span className="t-caption text-faint">{draft.body.length}/{BODY_MAX}</span>
        </div>
        <p className="mt-1.5 t-caption text-muted">{NAME_TAG} becomes the client's name{leadName ? `, e.g. ${leadName}` : ''}.</p>
      </div>
      <div>
        <span className="label">Suggest for <span className="font-normal text-faint">(optional)</span></span>
        <div className="flex flex-wrap gap-2">
          {['', ...STATUSES].map((s) => (
            <button key={s || 'none'} type="button" className="chip" aria-pressed={draft.status === s} onClick={() => setDraft((d) => ({ ...d, status: s }))}>{s || 'Any lead'}</button>
          ))}
        </div>
        <p className="mt-1.5 t-caption text-muted">Shown first for leads with this status.</p>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" className="btn-plain" onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  )
}

/**
 * Saved WhatsApp messages. With a lead: pick one (or Custom message) to open the client's chat.
 * Without one (Account), or with `manage`: add, edit and delete them.
 */
export default function WhatsAppSheet({ open, onClose, lead, manage = false }) {
  const [view, setView] = useState('choose') // choose | manage | edit
  const [templates, setTemplates] = useState(null)
  const [failed, setFailed] = useState(false)
  const [draft, setDraft] = useState(null) // { id, title, body, status, back }: kept if the panel closes by accident
  const [saving, setSaving] = useState(false)
  const [toDelete, setToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const load = () => {
    setFailed(false)
    api('/templates').then((d) => setTemplates(d.templates)).catch(() => setFailed(true))
  }
  useEffect(() => {
    if (!open) return
    setView(lead && !manage ? 'choose' : 'manage') // a kept draft comes back when that message is opened again
    load()
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const startEdit = (t, back) => {
    if (!draft || draft.id !== (t?._id ?? null)) setDraft({ id: t?._id ?? null, title: t?.title ?? '', body: t?.body ?? '', status: t?.status ?? '', back })
    setView('edit')
  }
  const stopEdit = () => { setView(draft?.back || 'manage'); setDraft(null) }

  async function save(e) {
    e.preventDefault()
    if (!draft.title.trim()) return toast.error('Give the message a title')
    if (!draft.body.trim()) return toast.error('Write the message')
    setSaving(true)
    try {
      const body = { title: draft.title, body: draft.body, status: draft.status }
      const { template } = draft.id
        ? await api(`/templates/${draft.id}`, { method: 'PATCH', body })
        : await api('/templates', { method: 'POST', body })
      setTemplates((list) => (draft.id ? list.map((t) => (t._id === template._id ? template : t)) : [...list, template]))
      haptic(20)
      toast.success('Message saved')
      stopEdit()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    setDeleting(true)
    try {
      await api(`/templates/${toDelete._id}`, { method: 'DELETE' })
      setTemplates((list) => list.filter((t) => t._id !== toDelete._id))
      toast.success('Message deleted')
      setToDelete(null)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setDeleting(false)
    }
  }

  const count = templates ? ` · ${templates.length}/${MAX_TEMPLATES}` : ''
  const heading = {
    choose: ['WhatsApp', lead ? `Message ${lead.ownerName}` : undefined],
    manage: ['WhatsApp messages', `Only you can see these${count}`],
    edit: [draft?.id ? 'Edit message' : 'New message', undefined],
  }[view]

  return (
    <>
      <Sheet open={open} onClose={() => !saving && onClose()} title={heading[0]} description={heading[1]}>
        {view === 'choose' && lead && (
          <Choose lead={lead} templates={templates} failed={failed} onRetry={load} onPick={() => { haptic(10); onClose() }}
            onAdd={() => startEdit(null, 'choose')} onManage={() => setView('manage')} />
        )}
        {view === 'manage' && (
          <Manage templates={templates} failed={failed} onRetry={load} onBack={lead && !manage ? () => setView('choose') : undefined}
            onEdit={(t) => startEdit(t, 'manage')} onDelete={setToDelete} />
        )}
        {view === 'edit' && draft && (
          <Editor draft={draft} setDraft={setDraft} leadName={lead?.ownerName} saving={saving} onSave={save} onCancel={stopEdit} />
        )}
      </Sheet>
      <ConfirmDialog open={Boolean(toDelete)} title="Delete this message?" message={toDelete ? `"${toDelete.title}" will be removed.` : ''}
        busy={deleting} onConfirm={remove} onCancel={() => setToDelete(null)} />
    </>
  )
}
