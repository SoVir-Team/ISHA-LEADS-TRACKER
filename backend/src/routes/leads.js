import { Router } from 'express';
import mongoose from 'mongoose';
import Lead, { FOLLOW_UPS, LEAD_STATUSES, MAX_PHOTOS } from '../models/Lead.js';
import User from '../models/User.js';
import ExportLog, { EXPORT_MAX, EXPORT_WINDOW_MS, EXPORTS_PER_WINDOW } from '../models/ExportLog.js';
import { requireRole } from '../middleware/auth.js';
import { deletePhotos, isOurPhoto } from '../cloudinary.js';
import { areaFilter, canDelete, canRestore, canView, canViewAll, NOT_ALLOWED_TO_VIEW, normalizeArea, purgeCutoff, UNDO_MS } from '../lib/leadRules.js';
import { canonicalArea } from '../lib/canonicalArea.js';
import { withPhoneLock } from '../lib/phoneLock.js';

const router = Router();
const PAGE_SIZE = 20;

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Every normal read skips leads that are in the Bin.
const live = (filter = {}) => ({ ...filter, deletedAt: null });

// Same limits as the Lead model, checked here so people get a plain message.
const TEXT_LIMITS = [['ownerName', 'Owner name', 100], ['address', 'Address', 500], ['remarks', 'Remarks', 2000]];

// Pick and validate the fields a user is allowed to set.
function readLeadInput(body = {}) {
  const data = {
    ownerName: String(body.ownerName ?? '').trim(),
    phone: String(body.phone ?? '').replace(/\D/g, '').slice(-10),
    address: String(body.address ?? '').trim(),
    // An app that hasn't refreshed since there was a single "Follow-up" still sends it.
    status: body.status === 'Follow-up' ? FOLLOW_UPS[0] : body.status,
    area: normalizeArea(body.area),
    remarks: String(body.remarks ?? '').trim(),
    photos: Array.isArray(body.photos) ? body.photos.map((p) => ({ url: p?.url, publicId: p?.publicId })) : [],
  };
  if (!data.ownerName) return { error: 'Owner name is required' };
  for (const [field, label, max] of TEXT_LIMITS) {
    if (data[field].length > max) return { error: `${label} can be at most ${max} characters` };
  }
  if (!/^[6-9]\d{9}$/.test(data.phone)) return { error: 'Enter a valid 10-digit mobile number' };
  if (!data.address) return { error: 'Address is required' };
  if (!data.area) return { error: 'Area is required' };
  if (!LEAD_STATUSES.includes(data.status)) return { error: 'Choose a status' };
  if (data.photos.length > MAX_PHOTOS) return { error: `At most ${MAX_PHOTOS} photos allowed` };
  if (!data.photos.every(isOurPhoto)) return { error: 'Invalid photo' };
  // Site pin: only changed when sent, so an edit without it keeps the saved one. null clears it.
  if (body.location !== undefined) {
    data.location = readLocation(body.location);
    if (data.location === false) return { error: 'Invalid location' };
  }
  return { data };
}

const inRange = (n, limit) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= limit;
function readLocation(value) {
  if (value === null) return null;
  if (!value || typeof value !== 'object' || !inRange(value.lat, 90) || !inRange(value.lng, 180)) return false;
  return { lat: value.lat, lng: value.lng };
}

// For anything that shows the whole team's leads.
const requireViewAll = (req, res, next) => (canViewAll(req.user) ? next() : res.status(403).json({ message: NOT_ALLOWED_TO_VIEW }));

// One phone number, one live lead. Leads in the Bin don't count.
// Everyone is told who added it, so two people don't visit one client; the link only goes to those who may open it.
async function duplicateOf(phone, user, exceptId) {
  const other = await Lead.findOne(live({ phone, ...(exceptId && { _id: { $ne: exceptId } }) }))
    .select('_id createdBy').populate('createdBy', 'name').lean();
  return other && {
    message: `A lead with this phone number already exists (added by ${other.createdBy?.name || 'someone'})`,
    ...(canView(other, user) && { existingId: other._id }),
  };
}

async function paginate(filter, page) {
  const p = Math.max(1, parseInt(page, 10) || 1);
  const [items, total] = await Promise.all([
    Lead.find(live(filter))
      .sort({ createdAt: -1 })
      .skip((p - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .select('ownerName phone address area status createdAt createdBy photos')
      .populate('createdBy', 'name')
      .lean(),
    Lead.countDocuments(live(filter)),
  ]);
  return { items, total, page: p, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

function searchFilter(search) {
  const text = String(search || '').trim().slice(0, 100);
  if (!text) return {};
  const rx = new RegExp(escapeRegex(text), 'i');
  return { $or: [{ ownerName: rx }, { phone: rx }, { address: rx }, { area: rx }] };
}

// "Follow-up" means any of the three follow-up stages.
function statusFilter(status) {
  if (status === 'Follow-up') return { status: { $in: FOLLOW_UPS } };
  return LEAD_STATUSES.includes(status) ? { status } : {};
}

// The filters behind My Leads and All Leads. Export uses the same two, so a file matches the screen.
function mineFilter(user, { search, status, area }) {
  return { createdBy: user._id, ...searchFilter(search), ...statusFilter(status), ...areaFilter(area) };
}

function allFilter({ search, staff, status, area, from, to }) {
  const filter = {};
  if (staff && mongoose.isValidObjectId(staff)) filter.createdBy = staff;
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(`${from}T00:00:00+05:30`);
    if (to) filter.createdAt.$lte = new Date(`${to}T23:59:59.999+05:30`);
  }
  return Object.assign(filter, statusFilter(status), areaFilter(area), searchFilter(search));
}

// Counts for the Home dashboard: total, last 7 days, and per status.
async function stats(filter) {
  const match = live(filter);
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [total, week, groups] = await Promise.all([
    Lead.countDocuments(match),
    Lead.countDocuments({ ...match, createdAt: { $gte: weekAgo } }),
    Lead.aggregate([{ $match: match }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);
  const byStatus = Object.fromEntries(LEAD_STATUSES.map((s) => [s, 0]));
  for (const g of groups) if (g._id in byStatus) byStatus[g._id] = g.n;
  byStatus['Follow-up'] = FOLLOW_UPS.reduce((sum, s) => sum + byStatus[s], 0);
  return { total, week, byStatus };
}

// My Leads: only the current user's leads, optionally searched / filtered by status.
router.get('/mine', async (req, res) => res.json(await paginate(mineFilter(req.user, req.query), req.query.page)));

router.get('/mine/stats', async (req, res) => res.json(await stats({ createdBy: req.user._id })));

// The whole team's numbers.
router.get('/stats', requireViewAll, async (req, res) => res.json(await stats({})));

// Areas with how many leads each, across the whole team (or only mine with ?mine=1).
// Feeds the Area suggestions in the form and the Area filters.
router.get('/areas', async (req, res) => {
  const match = live(req.query.mine === '1' ? { createdBy: req.user._id } : {});
  const rows = await Lead.aggregate([
    { $match: match },
    { $group: { _id: { $ifNull: ['$area', ''] }, count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
  ]);
  // Without permission the form still suggests the team's area names, but not how many leads each has.
  const counts = req.query.mine === '1' || canViewAll(req.user);
  res.json({ areas: rows.map((r) => ({ area: r._id, ...(counts && { count: r.count }) })) });
});

// Permanently remove leads that have been in the Bin longer than 30 days, with their photos.
async function purgeExpired() {
  const expired = await Lead.find({ deletedAt: { $ne: null, $lt: purgeCutoff() } }).select('photos').lean();
  if (!expired.length) return;
  await Lead.deleteMany({ _id: { $in: expired.map((l) => l._id) } });
  await deletePhotos(expired.flatMap((l) => l.photos.map((p) => p.publicId)));
}

// Bin (admin): deleted leads, newest first.
router.get('/bin', requireRole('admin'), async (req, res) => {
  await purgeExpired();
  const items = await Lead.find({ deletedAt: { $ne: null } })
    .sort({ deletedAt: -1 })
    .limit(200)
    .select('ownerName phone address area status createdAt createdBy deletedAt deletedBy photos')
    .populate('createdBy', 'name')
    .populate('deletedBy', 'name')
    .lean();
  res.json({ items });
});

// Team members' names (no emails), for the "Added by" filter.
router.get('/staff', requireViewAll, async (req, res) => {
  const users = await User.find().sort({ name: 1 }).select('name').lean();
  res.json({ staff: users.map((u) => ({ id: String(u._id), name: u.name })) });
});

// All Leads (admin, and staff the admin allows): search + filter by staff, status and date range.
router.get('/', requireViewAll, async (req, res) => res.json(await paginate(allFilter(req.query), req.query.page)));

const EXPORT_FILTERS = { mine: ['search', 'status', 'area'], all: ['search', 'staff', 'status', 'area', 'from', 'to'] };
const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

// Every lead matching the screen's filters, for an Excel or PDF file. A POST, because it
// records who took the data (see ExportLog).
router.post('/export', async (req, res) => {
  const { scope, format } = req.body ?? {};
  if (!Object.hasOwn(EXPORT_FILTERS, scope)) return res.status(400).json({ message: 'Invalid export' });
  if (format !== 'xlsx' && format !== 'pdf') return res.status(400).json({ message: 'Invalid export' });
  // Staff take only their own leads out of the app, even when allowed to view everyone's.
  if (scope === 'all' && req.user.role !== 'admin') return res.status(403).json({ message: "Only the admin can export the whole team's leads" });
  // Only plain text goes on, so nothing in the body can become a database operator.
  const filters = {};
  for (const key of EXPORT_FILTERS[scope]) {
    const value = req.body[key];
    if (typeof value === 'string' && value.trim()) filters[key] = value.trim().slice(0, 100);
  }
  if ([filters.from, filters.to].some((day) => day && !isDay(day))) return res.status(400).json({ message: 'Invalid date' });

  const match = live(scope === 'mine' ? mineFilter(req.user, filters) : allFilter(filters));
  const total = await Lead.countDocuments(match);
  if (!total) return res.status(404).json({ message: 'There are no leads to export' });
  if (total > EXPORT_MAX) {
    return res.status(413).json({ message: `That is more than ${EXPORT_MAX} leads. Narrow the filters and export again.` });
  }

  // For the history, so the admin sees a name and not an id.
  if (filters.staff && mongoose.isValidObjectId(filters.staff)) {
    const person = await User.findById(filters.staff).select('name').lean();
    if (person) filters.staffName = person.name;
  }

  // Record first, then count the exports up to this one, so requests sent all at once can't slip past together.
  const mine = await ExportLog.create({ user: req.user._id, userName: req.user.name, scope, format, filters, count: total });
  const since = new Date(Date.now() - EXPORT_WINDOW_MS);
  if ((await ExportLog.countDocuments({ user: req.user._id, createdAt: { $gte: since }, _id: { $lte: mine._id } })) > EXPORTS_PER_WINDOW) {
    await mine.deleteOne();
    return res.status(429).json({ message: 'Too many exports. Please wait a few minutes.' });
  }

  const items = await Lead.find(match)
    .sort({ createdAt: -1 })
    .limit(EXPORT_MAX)
    .select('ownerName phone address area status remarks createdAt createdBy location')
    .populate('createdBy', 'name')
    .lean();
  res.json({ items, total: items.length, exportedBy: req.user.name, exportedAt: new Date() });
});

router.get('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Lead not found' });
  const lead = await Lead.findById(req.params.id).populate('createdBy', 'name').populate('updatedBy', 'name').lean();
  if (!lead) return res.status(404).json({ message: 'Lead not found' });
  // Only the admin can open a lead that is in the Bin (read-only).
  if (lead.deletedAt && req.user.role !== 'admin') return res.status(404).json({ message: 'Lead not found' });
  if (!canView(lead, req.user)) return res.status(403).json({ message: NOT_ALLOWED_TO_VIEW });
  const deleted = Boolean(lead.deletedAt);
  const owns = !deleted && canDelete(lead, req.user);
  res.json({ lead, canEdit: owns, canDelete: owns, canRemovePhotos: owns });
});

router.post('/', async (req, res) => {
  const { data, error } = readLeadInput(req.body);
  if (error) return res.status(400).json({ message: error });
  data.area = await canonicalArea(data.area);
  await withPhoneLock(data.phone, async () => {
    const dup = await duplicateOf(data.phone, req.user);
    if (dup) return res.status(409).json(dup);
    const lead = await Lead.create({ ...data, createdBy: req.user._id });
    res.status(201).json({ lead });
  });
});

// Edit: staff edit their own leads, the admin any lead. We record who saved it last.
router.put('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Lead not found' });
  const lead = await Lead.findOne(live({ _id: req.params.id }));
  if (!lead) return res.status(404).json({ message: 'Lead not found' });
  if (!canDelete(lead, req.user)) return res.status(403).json({ message: 'You can only edit your own leads' });

  const { data, error } = readLeadInput(req.body);
  if (error) return res.status(400).json({ message: error });
  if (data.area.toLowerCase() !== (lead.area || '').toLowerCase()) data.area = await canonicalArea(data.area);

  const keep = new Set(data.photos.map((p) => p.publicId));
  const removed = lead.photos.map((p) => p.publicId).filter((id) => !keep.has(id));
  // A photo we already have keeps its stored url, so a kept id can't point at a different picture.
  const stored = new Map(lead.photos.map((p) => [p.publicId, p]));
  data.photos = data.photos.map((p) => stored.get(p.publicId) ?? p);
  const changedPhone = data.phone !== lead.phone;
  await withPhoneLock(data.phone, async () => {
    const dup = changedPhone && (await duplicateOf(data.phone, req.user, lead._id));
    if (dup) return res.status(409).json(dup);
    Object.assign(lead, data);
    lead.updatedBy = req.user._id;
    await lead.save();
    await deletePhotos(removed);
    res.json({ lead });
  });
});

const findLead = async (id, filter = {}) => (mongoose.isValidObjectId(id) ? Lead.findOne({ _id: id, ...filter }) : null);

// Delete = move to the Bin. Staff: their own leads. Admin: any lead.
// Photos are kept so a restore brings them back.
router.delete('/:id', async (req, res) => {
  const lead = await findLead(req.params.id, { deletedAt: null });
  if (!lead) return res.status(404).json({ message: 'Lead not found' });
  if (!canDelete(lead, req.user)) return res.status(403).json({ message: 'You can only delete your own leads' });
  lead.deletedAt = new Date();
  lead.deletedBy = req.user._id;
  await lead.save({ timestamps: false });
  purgeExpired().catch((err) => console.error('Bin cleanup failed:', err.message));
  res.json({ ok: true, undoUntil: new Date(lead.deletedAt.getTime() + UNDO_MS) });
});

// Restore from the Bin: the admin anytime; whoever deleted it, within 10 minutes (Undo).
router.post('/:id/restore', async (req, res) => {
  const lead = await findLead(req.params.id, { deletedAt: { $ne: null } });
  if (!lead) return res.status(404).json({ message: 'Lead not found in the Bin' });
  if (!canRestore(lead, req.user)) return res.status(403).json({ message: 'Too late to undo. Ask the admin to restore it from the Bin.' });
  await withPhoneLock(lead.phone, async () => {
    const dup = await duplicateOf(lead.phone, req.user, lead._id);
    if (dup) return res.status(409).json(dup);
    lead.deletedAt = null;
    lead.deletedBy = null;
    await lead.save({ timestamps: false });
    res.json({ ok: true });
  });
});

// Delete forever (admin, from the Bin): removes the lead and its photos.
router.delete('/:id/permanent', requireRole('admin'), async (req, res) => {
  const lead = await findLead(req.params.id, { deletedAt: { $ne: null } });
  if (!lead) return res.status(404).json({ message: 'Lead not found in the Bin' });
  await lead.deleteOne();
  await deletePhotos(lead.photos.map((p) => p.publicId));
  res.json({ ok: true });
});

export default router;
