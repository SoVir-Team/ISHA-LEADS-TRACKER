// The quick time choices for a reminder, and how a reminder's time reads. All in the phone's local time.

export const presets = [
  { key: '10m', label: '10 min', minutes: 10 },
  { key: '30m', label: '30 min', minutes: 30 },
  { key: '1h', label: '1 hour', minutes: 60 },
  { key: '2h', label: '2 hours', minutes: 120 },
]

// The time a choice means if picked at `now`: on the minute, as shown (10 min at 2:30:45 is 2:40:00).
export function presetTime(key, now = new Date()) {
  const preset = presets.find((p) => p.key === key)
  if (!preset) return null
  const due = new Date(now.getTime() + preset.minutes * 60_000)
  due.setSeconds(0, 0)
  return due
}

const two = (n) => String(n).padStart(2, '0')
// The value format of <input type="datetime-local">.
export const toInputValue = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`

export function whenLabel(value, now = new Date()) {
  const d = new Date(value)
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const days = Math.round((day(d) - day(now)) / 86_400_000)
  const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
  if (days === 0) return `Today, ${time}`
  if (days === 1) return `Tomorrow, ${time}`
  const date = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(d.getFullYear() !== now.getFullYear() && { year: 'numeric' }) })
  return `${date}, ${time}`
}
