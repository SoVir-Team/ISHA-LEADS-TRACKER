// Lead lists come 20 to a page. Keep this in step with PAGE_SIZE in backend/src/routes/leads.js.
export const PAGE_SIZE = 20

// The serial number of the first lead on a page, so numbering carries on across pages.
export function serialStart(page) {
  const p = Math.floor(Number(page))
  return (Number.isFinite(p) && p > 1 ? p - 1 : 0) * PAGE_SIZE + 1
}
