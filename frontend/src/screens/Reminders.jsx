'use client'
import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Link, leadHref } from '@/lib/router'
import { api, haptic } from '@/lib/api'
import { presetTime, whenLabel } from '@/lib/reminderTimes'
import { enablePush, pushState } from '@/lib/push'
import PageHeader from '@/components/PageHeader'
import ReminderSheet from '@/components/ReminderSheet'
import ConfirmDialog from '@/components/ConfirmDialog'
import EmptyState from '@/components/EmptyState'
import { LeadListSkeleton } from '@/components/Skeleton'
import Icon from '@/components/Icon'

const NOTICE = {
  default: 'Turn on notifications so your phone tells you when a reminder is due.',
  denied: "Notifications are blocked for this app. Turn them on in your phone's settings: hold the app icon, open App info (or Site settings), then Notifications.",
  install: 'On iPhone, add this app to your Home Screen first (Share, then Add to Home Screen) to get notifications.',
  unsupported: "This browser can't show notifications. Your reminders are still listed here.",
}

const TABS = [['upcoming', 'Upcoming'], ['past', 'Past']]

function PushNotice() {
  const [state, setState] = useState('on')
  useEffect(() => { setState(pushState()) }, [])
  if (!NOTICE[state]) return null

  const turnOn = async () => {
    const next = await enablePush()
    setState(next)
    if (next === 'on') toast.success('Notifications are on')
    else if (next === 'off') toast.error('Notifications are not set up on the server yet')
    else if (next === 'error') toast.error("Couldn't turn on notifications. Please try again.")
  }

  return (
    <div className="card mb-5 flex items-start gap-3 bg-gold-soft p-4">
      <Icon name="info" className="mt-0.5 h-5 w-5 shrink-0 text-gold-strong" />
      <div className="min-w-0 flex-1">
        <p className="text-sm">{NOTICE[state]}</p>
        {state === 'default' && <button className="btn-primary mt-3 h-10 min-h-0 px-4 text-sm" onClick={turnOn}>Turn on notifications</button>}
      </div>
    </div>
  )
}

function Item({ reminder, past, onEdit, onSnooze, onDone, onDelete }) {
  const { lead } = reminder
  const small = 'btn-plain h-9 min-h-0 px-3 text-sm'
  return (
    <li className="px-4 py-3.5 sm:px-5">
      <div className={`break-words whitespace-pre-line ${reminder.done ? 'text-faint line-through' : ''}`}>{reminder.note}</div>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 t-caption text-muted">
        <span className="inline-flex items-center gap-1"><Icon name="clock" className="h-3.5 w-3.5" /> {whenLabel(reminder.dueAt)}</span>
        {lead && !lead.deletedAt && <Link to={leadHref(lead._id)} className="font-medium text-gold-strong">{lead.ownerName}</Link>}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {!reminder.done && <button className={small} onClick={() => onSnooze(reminder)}>Snooze 1 hour</button>}
        {!reminder.done && <button className={small} onClick={() => onDone(reminder)}>Done</button>}
        {!past && <button className={small} onClick={() => onEdit(reminder)}>Edit</button>}
        <button className={`${small} ml-auto text-bad`} onClick={() => onDelete(reminder)} aria-label="Delete reminder">
          <Icon name="trash" className="h-4 w-4" />
        </button>
      </div>
    </li>
  )
}

export default function Reminders() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [sheet, setSheet] = useState(null) // { reminder } while open
  const [toDelete, setToDelete] = useState(null)
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState('upcoming')

  const load = useCallback(() => api('/reminders').then((d) => { setData(d); setError('') }).catch((e) => setError(e.message)), [])

  // Reload when the app comes back to the front: a reminder may have gone off meanwhile.
  useEffect(() => {
    load()
    const onShow = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [load])

  async function change(request, message) {
    try {
      await request()
      haptic(10)
      if (message) toast.success(message)
      await load()
    } catch (err) {
      toast.error(err.message)
    }
  }

  const snooze = (r) => {
    const due = presetTime('1h')
    change(() => api(`/reminders/${r._id}`, { method: 'PATCH', body: { dueAt: due.toISOString() } }), `Snoozed to ${whenLabel(due)}`)
  }
  const done = (r) => change(() => api(`/reminders/${r._id}`, { method: 'PATCH', body: { done: true } }), 'Marked done')

  async function remove() {
    setBusy(true)
    await change(() => api(`/reminders/${toDelete._id}`, { method: 'DELETE' }))
    setBusy(false)
    setToDelete(null)
  }

  const list = (items, past) => (
    <ul className="group-list">
      {items.map((r) => (
        <Item key={r._id} reminder={r} past={past} onEdit={(reminder) => setSheet({ reminder })} onSnooze={snooze} onDone={done} onDelete={setToDelete} />
      ))}
    </ul>
  )

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Reminders" subtitle="Only you can see these" back="/" />
      <PushNotice />
      <button className="btn-primary mb-6 w-full" onClick={() => setSheet({})}>
        <Icon name="plus" className="h-5 w-5" /> New reminder
      </button>

      {error && <p className="card p-6 text-center font-semibold text-bad">{error}</p>}
      {!data && !error && <LeadListSkeleton rows={3} />}
      {data && !data.upcoming.length && !data.past.length && (
        <EmptyState icon="bell" title="No reminders yet" text="Set one and your phone will tell you when it's time." />
      )}
      {data && (data.upcoming.length > 0 || data.past.length > 0) && (
        <>
          {/* Side by side, like the status buttons on a lead */}
          <div className="mb-4 grid grid-cols-2 gap-2">
            {TABS.map(([key, label]) => (
              <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}
                className={`pressable flex min-h-12 items-center justify-center gap-2 rounded-2xl text-sm font-medium ${
                  tab === key ? 'bg-gold-soft text-fg ring-2 ring-gold' : 'bg-surface-2 text-muted ring-1 ring-line'
                }`}>
                {label} <span className="t-num text-faint">{data[key].length}</span>
              </button>
            ))}
          </div>
          {data[tab].length > 0 ? list(data[tab], tab === 'past') : (
            <p className="card p-6 text-center text-sm text-muted">{tab === 'past' ? 'No past reminders yet.' : 'Nothing coming up.'}</p>
          )}
        </>
      )}

      <ReminderSheet open={Boolean(sheet)} reminder={sheet?.reminder} lead={sheet?.reminder?.lead && !sheet.reminder.lead.deletedAt ? sheet.reminder.lead : undefined}
        onClose={() => setSheet(null)} onSaved={load} />
      <ConfirmDialog open={Boolean(toDelete)} title="Delete this reminder?" message={toDelete?.note} busy={busy}
        onConfirm={remove} onCancel={() => setToDelete(null)} />
    </div>
  )
}
