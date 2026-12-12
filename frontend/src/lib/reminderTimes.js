// The quick time choices for a reminder, and how a reminder's time reads. All in the phone's local time.

const minutes = (n) => (now) => new Date(now.getTime() + n * 60_000)
const dayAt = (days, hour) => (now) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour)

const PRESETS = [
  { key: '30m', label: '30 min', time: minutes(30) },
  { key: '1h', label: '1 hour', time: minutes(60) },
  { key: '2h', label: '2 hours', time: minutes(120) },
  { key: 'today4', label: 'Today 4 PM', time: dayAt(0, 16) },
  { key: 'tomorrow10', label: 'Tomorrow 10 AM', time: dayAt(1, 10) },
]

// The time a choice means if picked at `now`, or null if it has already passed.
export function presetTime(key, now = new Date()) {
  const time = PRESETS.find((p) => p.key === key)?.time(now)
  return time && time > now ? time : null
}

export const presets = (now = new Date()) => PRESETS.filter((p) => presetTime(p.key, now))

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
