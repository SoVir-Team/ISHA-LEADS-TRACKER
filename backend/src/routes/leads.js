import { Router } from 'express';
import mongoose from 'mongoose';
import Lead, { LEAD_STATUSES, MAX_PHOTOS } from '../models/Lead.js';
import User from '../models/User.js';
import { requireRole } from '../middleware/auth.js';
import { deletePhotos, isOurPhoto } from '../cloudinary.js';
import { areaFilter, canDelete, canRestore, normalizeArea, purgeCutoff, UNDO_MS } from '../lib/leadRules.js';
import { canonicalArea } from '../lib/canonicalArea.js';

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
    status: body.status,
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

// One phone number, one live lead. Leads in the Bin don't count.
async function duplicateOf(phone, exceptId) {
  const other = await Lead.findOne(live({ phone, ...(exceptId && { _id: { $ne: exceptId } }) }))
    .select('_id createdBy').populate('createdBy', 'name').lean();
  return other && {
    message: `A lead with this phone number already exists (added by ${other.createdBy?.name || 'someone'})`,
    existingId: other._id,
  };
}

// Saves for the same number run one after another, so two saves at the same moment can't both
// pass the duplicate check. Works because the API runs as one process (deploy/ecosystem.config.cjs).
const phoneQueues = new Map();
async function onePerPhone(phone, fn) {
  const run = (phoneQueues.get(phone) || Promise.resolve()).then(fn);
  const tail = run.catch(() => {});
  phoneQueues.set(phone, tail);
  try {
    return await run;
  } finally {
    if (phoneQueues.get(phone) === tail) phoneQueues.delete(phone);
  }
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

const statusFilter = (status) => (LEAD_STATUSES.includes(status) ? { status } : {});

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
  return { total, week, byStatus };
}

// My Leads: only the current user's leads, optionally searched / filtered by status.
router.get('/mine', async (req, res) => {
  const filter = { createdBy: req.user._id, ...searchFilter(req.query.search), ...statusFilter(req.query.status), ...areaFilter(req.query.area) };
  res.json(await paginate(filter, req.query.page));
});

router.get('/mine/stats', async (req, res) => res.json(await stats({ createdBy: req.user._id })));

// The whole team's numbers (everyone can see them).
router.get('/stats', async (req, res) => res.json(await stats({})));

// Areas with how many leads each, across the whole team (or only mine with ?mine=1).
// Feeds the Area suggestions in the form and the Area filters.
router.get('/areas', async (req, res) => {
  const match = live(req.query.mine === '1' ? { createdBy: req.user._id } : {});
  const rows = await Lead.aggregate([
    { $match: match },
    { $group: { _id: { $ifNull: ['$area', ''] }, count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
  ]);
  res.json({ areas: rows.map((r) => ({ area: r._id, count: r.count })) });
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
router.get('/staff', async (req, res) => {
  const users = await User.find().sort({ name: 1 }).select('name').lean();
  res.json({ staff: users.map((u) => ({ id: String(u._id), name: u.name })) });
});

// All Leads (everyone): search + filter by staff, status and date range.
router.get('/', async (req, res) => {
  const { search, staff, status, area, from, to, page } = req.query;
  const filter = {};
  if (staff && mongoose.isValidObjectId(staff)) filter.createdBy = staff;
  if (status && LEAD_STATUSES.includes(status)) filter.status = status;
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(`${from}T00:00:00+05:30`);
    if (to) filter.createdAt.$lte = new Date(`${to}T23:59:59.999+05:30`);
  }
  Object.assign(filter, areaFilter(area), searchFilter(search));
  res.json(await paginate(filter, page));
});

router.get('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Lead not found' });
  const lead = await Lead.findById(req.params.id).populate('createdBy', 'name').populate('updatedBy', 'name').lean();
  if (!lead) return res.status(404).json({ message: 'Lead not found' });
  // Only the admin can open a lead that is in the Bin (read-only).
  if (lead.deletedAt && req.user.role !== 'admin') return res.status(404).json({ message: 'Lead not found' });
  const deleted = Boolean(lead.deletedAt);
  const owns = !deleted && canDelete(lead, req.user);
  res.json({ lead, canEdit: owns, canDelete: owns, canRemovePhotos: owns });
});

router.post('/', async (req, res) => {
  const { data, error } = readLeadInput(req.body);
  if (error) return res.status(400).json({ message: error });
  data.area = await canonicalArea(data.area);
  await onePerPhone(data.phone, async () => {
    const dup = await duplicateOf(data.phone);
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
  await onePerPhone(data.phone, async () => {
    const dup = changedPhone && (await duplicateOf(data.phone, lead._id));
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
  await onePerPhone(lead.phone, async () => {
    const dup = await duplicateOf(lead.phone, lead._id);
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
