'use client'
import { useEffect, useState } from 'react'
import { Link } from '@/lib/router'
import { api } from '@/lib/api'
import { whenLabel } from '@/lib/reminderTimes'
import Icon from './Icon'

// The next few reminders on Home, and the way into the Reminders screen.
export default function UpcomingReminders() {
  const [upcoming, setUpcoming] = useState([])
  useEffect(() => { api('/reminders').then((d) => setUpcoming(d.upcoming.slice(0, 3))).catch(() => {}) }, [])

  return (
    <section className="mt-8">
      <div className="mb-3 flex items-end justify-between px-1">
        <h2 className="t-overline text-muted">Reminders</h2>
        {upcoming.length > 0 && <Link to="/reminders" className="text-sm font-medium text-gold-strong">See all</Link>}
      </div>
      <Link to="/reminders" className="group-list block">
        {upcoming.length === 0 && (
          <div className="row-hover flex items-center gap-3 px-4 py-3.5 sm:px-5">
            <Icon name="bell" className="h-5 w-5 text-gold-strong" /> Set a reminder
            <Icon name="chevronRight" className="ml-auto h-4 w-4 text-faint" />
          </div>
        )}
        {upcoming.map((r) => (
          <div key={r._id} className="row-hover flex items-center gap-3 px-4 py-3.5 sm:px-5">
            <Icon name="bell" className="h-5 w-5 shrink-0 text-gold-strong" />
            <span className="min-w-0 flex-1 truncate">{r.lead ? `${r.lead.ownerName}: ` : ''}{r.note}</span>
            <span className="shrink-0 t-caption text-muted">{whenLabel(r.dueAt)}</span>
          </div>
        ))}
      </Link>
    </section>
  )
}
