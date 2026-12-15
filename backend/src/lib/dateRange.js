// Day ranges ("2026-12-01" to "2026-12-31") for the lead lists and exports. Days are India days (+05:30).

export const STAFF_EXPORT_DAYS = 31; // the most days of leads a staff member can take out in one file

const DAY = 24 * 60 * 60 * 1000;

// A real calendar day written YYYY-MM-DD (so "2026-02-30" is not one).
export function isDay(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const date = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === s;
}

// Days from `from` to `to`, counting both. Only for two valid days.
export const daysInRange = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY) + 1;

// The createdAt condition for a range, or {} when neither end is a valid day (a bad value is ignored, not an error).
export function createdBetween(from, to) {
  const range = {};
  if (isDay(from)) range.$gte = new Date(`${from}T00:00:00+05:30`);
  if (isDay(to)) range.$lte = new Date(`${to}T23:59:59.999+05:30`);
  return range.$gte || range.$lte ? { createdAt: range } : {};
}

// A plain message if this person may not export that range, else null.
// Staff choose both days and at most STAFF_EXPORT_DAYS apart. Admin may export any range.
export function exportRangeError(role, { from, to }) {
  if ((from && !isDay(from)) || (to && !isDay(to))) return 'Invalid date';
  if (from && to && to < from) return 'The end date is before the start date';
  if (role === 'admin') return null;
  if (!from || !to) return 'Choose a From and a To date to export';
  if (daysInRange(from, to) > STAFF_EXPORT_DAYS) return `You can export up to ${STAFF_EXPORT_DAYS} days at a time. Choose a shorter range.`;
  return null;
}
