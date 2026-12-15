// Pure rules for leads: who may delete/restore, and how areas are tidied and matched.
// Kept free of database code so they can be unit tested.

export const NO_AREA = '__none';
export const UNDO_MS = 10 * 60 * 1000; // the person who deleted a lead can undo for 10 minutes
export const BIN_DAYS = 30; // deleted leads stay in the Bin this long

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const idOf = (v) => String(v?._id ?? v ?? '');

// "  new   town  UDUPI " -> "New Town Udupi"
export function normalizeArea(value) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/(^|[\s(/-])\p{L}/gu, (m) => m.toUpperCase())
    .slice(0, 60);
}

export function areaFilter(area) {
  const value = String(area ?? '').trim();
  if (!value) return {};
  if (value === NO_AREA) return { area: { $in: ['', null] } };
  return { area: new RegExp(`^${escapeRegex(value.slice(0, 60))}$`, 'i') };
}

export const isOwner = (lead, user) => idOf(lead.createdBy) === idOf(user._id);

export const canDelete = (lead, user) => user.role === 'admin' || isOwner(lead, user);

export const canViewAll = (user) => user.role === 'admin' || user.canViewAll === true;
export const canView = (lead, user) => canViewAll(user) || isOwner(lead, user);
export const NOT_ALLOWED_TO_VIEW = "You are not authorised to view other staff's leads. Contact admin for permission.";

export function canRestore(lead, user, now = new Date()) {
  if (!lead.deletedAt) return false;
  if (user.role === 'admin') return true;
  return idOf(lead.deletedBy) === idOf(user._id) && now - new Date(lead.deletedAt) <= UNDO_MS;
}

export const purgeCutoff = (now = new Date()) => new Date(now.getTime() - BIN_DAYS * 24 * 60 * 60 * 1000);

// Best guess at the area from a free-text address: its last comma-separated part, minus a PIN code.
export function guessArea(address) {
  const parts = String(address ?? '').split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return '';
  const last = parts.at(-1).replace(/\b\d{6}\b/g, '').trim();
  return /\p{L}/u.test(last) ? normalizeArea(last) : '';
}
