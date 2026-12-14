// What goes into an exported file: the rows, the words that describe the filters, and the file name.
import { mapsHref } from './location.js'

// Excel can't open a link much over 2000 characters, and each Kannada letter takes 9 of them.
function mapLink(lead) {
  let address = lead.address || ''
  let href = mapsHref(lead)
  while (href.length > 2000) {
    address = Array.from(address).slice(0, -20).join('')
    href = mapsHref({ ...lead, address })
  }
  return href
}

export const dayLabel = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

// Leads from the API -> the rows of the file, numbered as on screen (newest first).
export function exportRows(items, origin) {
  return items.map((l, i) => ({
    sno: i + 1,
    owner: l.ownerName || '',
    phone: l.phone || '',
    area: l.area || '',
    address: l.address || '',
    status: l.status || '',
    remarks: l.remarks || '',
    date: new Date(l.createdAt),
    by: l.createdBy?.name || 'Unknown',
    map: mapLink(l),
    link: `${origin}/lead/?id=${encodeURIComponent(l._id)}`,
  }))
}

// The parts of the screen's filters in words, e.g. ['Kundapura', 'Follow-up'].
function filterWords({ area, status, staff, staffName, search, from, to }) {
  return [
    area && (area === '__none' ? 'No area' : area),
    status,
    staff && (staffName ? `by ${staffName}` : 'one staff member'),
    search && `search "${search}"`,
    from && to && `${dayLabel(from)} to ${dayLabel(to)}`,
    from && !to && `from ${dayLabel(from)}`,
    to && !from && `up to ${dayLabel(to)}`,
  ].filter(Boolean)
}

export const describeFilters = (filters) => filterWords(filters).join(', ') || 'All leads'

export function exportFileName(filters, date, ext) {
  const words = (filterWords(filters).join(' - ') || 'All leads')
    .replace(/[/\\:*?"<>|\p{Cc}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
    .trim()
  return `Leads - ${words} - ${dayLabel(date)}.${ext}`
}

// For the call sheet: rows grouped by area, A to Z, with "No area" at the end.
export function groupByArea(rows) {
  const groups = new Map()
  for (const row of rows) {
    const key = row.area.toLowerCase()
    if (!groups.has(key)) groups.set(key, { area: row.area || 'No area', rows: [] })
    groups.get(key).rows.push(row)
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (!a) - (!b) || a.localeCompare(b))
    .map(([, group]) => group)
}
