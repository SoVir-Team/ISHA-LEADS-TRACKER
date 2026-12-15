// Day ranges for the lead lists and exports. Days are written YYYY-MM-DD on this phone's own calendar,
// which is what the server reads (as India days). The server enforces the same export limit.

export const STAFF_EXPORT_DAYS = 31 // the most days of leads a staff member can export at once

const pad = (n) => String(n).padStart(2, '0')
export const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

// Quick choices. 'any' means no dates. Every other choice ends today and is at most 31 days.
export const PRESETS = [
  ['any', 'Any time'],
  ['today', 'Today'],
  ['7d', 'Last 7 days'],
  ['30d', 'Last 30 days'],
  ['month', 'This month'],
]

export function presetRange(key, now = new Date()) {
  const day = (back) => isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - back))
  switch (key) {
    case 'today': return { from: day(0), to: day(0) }
    case '7d': return { from: day(6), to: day(0) }
    case '30d': return { from: day(29), to: day(0) }
    case 'month': return { from: isoDay(new Date(now.getFullYear(), now.getMonth(), 1)), to: day(0) }
    default: return { from: '', to: '' }
  }
}

// Which quick choice the current dates are, else 'custom'.
export function activePreset(from, to, now = new Date()) {
  if (!from && !to) return 'any'
  return PRESETS.map(([key]) => key).find((key) => key !== 'any' && presetRange(key, now).from === from && presetRange(key, now).to === to) || 'custom'
}

// Days from `from` to `to`, counting both.
export const rangeDays = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1

// Why this person can't export these dates, or '' if they can.
export function exportRangeProblem(role, from, to) {
  if (from && to && to < from) return 'The end date is before the start date.'
  if (role === 'admin') return ''
  if (!from || !to) return `Choose a From and a To date to export (up to ${STAFF_EXPORT_DAYS} days).`
  if (rangeDays(from, to) > STAFF_EXPORT_DAYS) return `You can export up to ${STAFF_EXPORT_DAYS} days at a time. Choose a shorter range.`
  return ''
}

// A day moved forward (or, with a negative number, back).
export function shiftDay(day, by) {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + by)
  return d.toISOString().slice(0, 10)
}

const short = (day, withYear) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(withYear && { year: 'numeric' }), timeZone: 'UTC' })

// What the Date filter button says: '' for no dates, a quick choice's name, or the days themselves.
export function dateLabel(from, to, now = new Date()) {
  if (!from && !to) return ''
  const preset = activePreset(from, to, now)
  if (preset !== 'custom') return PRESETS.find(([key]) => key === preset)[1]
  if (!to) return `From ${short(from)}`
  if (!from) return `Up to ${short(to)}`
  if (from === to) return short(from)
  const years = from.slice(0, 4) !== to.slice(0, 4)
  return `${short(from, years)} - ${short(to, years)}`
}

// The dates an export will really use, and why:
//   'chosen' (as picked, or none for admin), 'default' (staff picked no range: the last 30 days),
//   'too-long' (staff over the limit: `suggestion` is the latest 31 days ending on their end day),
//   'backwards' (the end is before the start).
export function resolveExportRange(role, from, to, now = new Date()) {
  if (from && to && to < from) return { from, to, source: 'backwards', problem: exportRangeProblem(role, from, to) }
  if (role === 'admin') return { from, to, source: 'chosen', problem: '' }
  if (!from || !to) return { ...presetRange('30d', now), source: 'default', problem: '' }
  const problem = exportRangeProblem(role, from, to)
  if (problem) return { from, to, source: 'too-long', problem, suggestion: { from: shiftDay(to, -(STAFF_EXPORT_DAYS - 1)), to } }
  return { from, to, source: 'chosen', problem: '' }
}
