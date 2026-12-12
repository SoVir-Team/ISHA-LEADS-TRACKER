'use client'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { api, haptic } from '@/lib/api'
import { presetTime, presets, toInputValue, whenLabel } from '@/lib/reminderTimes'
import { enablePush } from '@/lib/push'
import Sheet from './Sheet'

const PROBLEM = {
  denied: 'but notifications are blocked. See the Reminders screen.',
  default: 'but notifications are not allowed yet. See the Reminders screen.',
  install: 'but first add this app to your Home Screen to get notified.',
  unsupported: "but this browser can't show notifications.",
  off: 'but notifications are not set up on the server yet.',
  error: "but this phone couldn't be signed up for notifications.",
}

// Create a reminder (optionally about a lead), or change one (pass `reminder`).
export default function ReminderSheet({ open, lead, reminder, onClose, onSaved }) {
  const [note, setNote] = useState('')
  const [choice, setChoice] = useState('1h') // a preset key, or 'pick'
  const [picked, setPicked] = useState('')
  const [saving, setSaving] = useState(false)

  // Fresh form each time it opens.
  useEffect(() => {
    if (!open) return
    const ahead = reminder && new Date(reminder.dueAt) > new Date()
    setNote(reminder?.note || '')
    setChoice(ahead ? 'pick' : '1h')
    setPicked(ahead ? toInputValue(new Date(reminder.dueAt)) : '')
  }, [open, reminder])

  async function save(e) {
    e.preventDefault()
    if (!note.trim()) return toast.error('Write what to remind you about')
    const due = choice === 'pick' ? new Date(picked) : presetTime(choice)
    if (!due || !(due > new Date())) return toast.error('Choose a time that is still ahead')

    const push = enablePush() // before any waiting, so the tap still counts for the permission question
    setSaving(true)
    try {
      const body = { note, dueAt: due.toISOString(), ...(lead && { leadId: lead._id }) }
      if (reminder) await api(`/reminders/${reminder._id}`, { method: 'PATCH', body })
      else await api('/reminders', { method: 'POST', body })
      haptic(20)
      onSaved?.()
      onClose()
      const state = await push
      if (state === 'on') toast.success(`Reminder set for ${whenLabel(due)}`)
      else toast(`Saved for ${whenLabel(due)}, ${PROBLEM[state]}`, { duration: 7000 })
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  const chip = (key, label) => (
    <button key={key} type="button" className="chip" aria-pressed={choice === key} onClick={() => setChoice(key)}>{label}</button>
  )

  return (
    <Sheet open={open} onClose={() => !saving && onClose()} title={reminder ? 'Change reminder' : 'Remind me'}
      description={lead ? `About ${lead.ownerName}` : undefined}>
      <form onSubmit={save} className="space-y-4">
        <div>
          <label htmlFor="reminder-note" className="label">What should I remind you about?</label>
          <textarea id="reminder-note" rows={3} maxLength={500} data-autofocus={!lead || undefined} className="input resize-none"
            value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Call back about the quotation" />
        </div>
        <div>
          <span className="label">When</span>
          <div className="flex flex-wrap gap-2">
            {presets().map((p) => chip(p.key, p.label))}
            {chip('pick', 'Pick date & time')}
          </div>
          {choice === 'pick' && (
            <input type="datetime-local" className="input mt-3" aria-label="Date and time" min={toInputValue(new Date())}
              value={picked} onChange={(e) => setPicked(e.target.value)} />
          )}
        </div>
        <button type="submit" className="btn-primary h-13 w-full text-base" disabled={saving}>{saving ? 'Saving…' : 'Save reminder'}</button>
      </form>
    </Sheet>
  )
}
