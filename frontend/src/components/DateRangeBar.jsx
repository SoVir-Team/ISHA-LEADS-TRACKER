'use client'
import { useState } from 'react'
import { activePreset, isoDay, PRESETS, presetRange } from '@/lib/dateRange'
import Icon from './Icon'

// Pick the days a list or export covers: a quick choice, or Custom with a From and a To date.
// `onChange({ from, to })` gets days written YYYY-MM-DD, or '' for no limit.
export default function DateRangeBar({ from, to, onChange, scroll = true, allowAny = true, showLabel = true, onPick }) {
  const active = activePreset(from, to)
  const [customOpen, setCustomOpen] = useState(false)
  const showDates = customOpen || active === 'custom'
  const today = isoDay(new Date())

  const pick = (key) => {
    setCustomOpen(false)
    onChange(presetRange(key))
    onPick?.()
  }

  return (
    <div className="space-y-2" role="group" aria-label="Filter by date added">
      <div className={`flex gap-2 ${scroll ? 'no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0' : 'flex-wrap'}`}>
        {showLabel && <span className="flex shrink-0 items-center gap-1.5 pr-1 t-overline text-muted"><Icon name="calendar" className="h-3.5 w-3.5" /> Date</span>}
        {PRESETS.filter(([key]) => allowAny || key !== 'any').map(([key, label]) => (
          <button key={key} type="button" className="chip shrink-0" aria-pressed={!showDates && active === key} onClick={() => pick(key)}>{label}</button>
        ))}
        <button type="button" className="chip shrink-0" aria-pressed={showDates} onClick={() => setCustomOpen(true)}>Custom</button>
      </div>
      {showDates && (
        <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2">
          <label className="block">
            <span className="label">From</span>
            <input type="date" className="input" value={from || ''} max={to || today} onChange={(e) => onChange({ from: e.target.value, to })} />
          </label>
          <label className="block">
            <span className="label">To</span>
            <input type="date" className="input" value={to || ''} min={from || undefined} max={today} onChange={(e) => onChange({ from, to: e.target.value })} />
          </label>
        </div>
      )}
    </div>
  )
}
