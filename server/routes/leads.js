import { Router } from 'express';
import mongoose from 'mongoose';
import Lead, { LEAD_STATUSES, MAX_PHOTOS } from '../models/Lead.js';
import { requireRole } from '../middleware/auth.js';
import { deletePhotos, isOurPhoto } from '../cloudinary.js';

const router = Router();
const PAGE_SIZE = 20;

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isOwner = (lead, user) => String(lead.createdBy?._id || lead.createdBy) === String(user._id);

// Pick and validate the fields a user is allowed to set.
function readLeadInput(body = {}) {
  const data = {
    ownerName: String(body.ownerName ?? '').trim(),
    phone: String(body.phone ?? '').replace(/\D/g, '').slice(-10),
    address: String(body.address ?? '').trim(),
    status: body.status,
    remarks: String(body.remarks ?? '').trim(),
    photos: Array.isArray(body.photos) ? body.photos.map((p) => ({ url: p?.url, publicId: p?.publicId })) : [],
  };
  if (!data.ownerName) return { error: 'Owner name is required' };
  if (!/^[6-9]\d{9}$/.test(data.phone)) return { error: 'Enter a valid 10-digit mobile number' };
  if (!data.address) return { error: 'Address is required' };
  if (!LEAD_STATUSES.includes(data.status)) return { error: 'Choose a status' };
  if (data.photos.length > MAX_PHOTOS) return { error: `At most ${MAX_PHOTOS} photos allowed` };
  if (!data.photos.every(isOurPhoto)) return { error: 'Invalid photo' };
  return { data };
}

async function paginate(filter, page) {
  const p = Math.max(1, parseInt(page, 10) || 1);
  const [items, total] = await Promise.all([
    Lead.find(filter)
      .sort({ createdAt: -1 })
      .skip((p - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .select('ownerName phone address status createdAt createdBy photos')
      .populate('createdBy', 'name')
      .lean(),
    Lead.countDocuments(filter),
  ]);
  return { items, total, page: p, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

function searchFilter(search) {
  const text = String(search || '').trim().slice(0, 100);
  if (!text) return {};
  const rx = new RegExp(escapeRegex(text), 'i');
  return { $or: [{ ownerName: rx }, { phone: rx }, { address: rx }] };
}

const statusFilter = (status) => (LEAD_STATUSES.includes(status) ? { status } : {});

// Counts for the Home dashboard: total, last 7 days, and per status.
async function stats(match) {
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
  const filter = { createdBy: req.user._id, ...searchFilter(req.query.search), ...statusFilter(req.query.status) };
  res.json(await paginate(filter, req.query.page));
});

router.get('/mine/stats', async (req, res) => res.json(await stats({ createdBy: req.user._id })));

// Admin: the whole team's numbers.
router.get('/stats', requireRole('admin'), async (req, res) => res.json(await stats({})));

// All Leads (admin): search + filter by staff, status and date range.
router.get('/', requireRole('admin'), async (req, res) => {
  const { search, staff, status, from, to, page } = req.query;
  const filter = {};
  if (staff && mongoose.isValidObjectId(staff)) filter.createdBy = staff;
  if (status && LEAD_STATUSES.includes(status)) filter.status = status;
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(`${from}T00:00:00+05:30`);
    if (to) filter.createdAt.$lte = new Date(`${to}T23:59:59.999+05:30`);
  }
  Object.assign(filter, searchFilter(search));
  res.json(await paginate(filter, page));
});

router.get('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Lead not found' });
  const lead = await Lead.findById(req.params.id).populate('createdBy', 'name email').lean();
  if (!lead) return res.status(404).json({ message: 'Lead not found' });
  if (req.user.role !== 'admin' && !isOwner(lead, req.user)) return res.status(403).json({ message: 'Not allowed' });
  res.json({ lead, canEdit: isOwner(lead, req.user), canDelete: req.user.role === 'admin' && isOwner(lead, req.user) });
});

router.post('/', async (req, res) => {
  const { data, error } = readLeadInput(req.body);
  if (error) return res.status(400).json({ message: error });
  const lead = await Lead.create({ ...data, createdBy: req.user._id });
  res.status(201).json({ lead });
});

// Edit: only the person who created the lead.
router.put('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Lead not found' });
  const lead = await Lead.findById(req.params.id);
  if (!lead) return res.status(404).json({ message: 'Lead not found' });
  if (!isOwner(lead, req.user)) return res.status(403).json({ message: 'You can only edit your own leads' });

  const { data, error } = readLeadInput(req.body);
  if (error) return res.status(400).json({ message: error });

  const keep = new Set(data.photos.map((p) => p.publicId));
  const removed = lead.photos.map((p) => p.publicId).filter((id) => !keep.has(id));
  Object.assign(lead, data);
  await lead.save();
  await deletePhotos(removed);
  res.json({ lead });
});

// Delete: admin only, and only their own leads.
router.delete('/:id', requireRole('admin'), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Lead not found' });
  const lead = await Lead.findById(req.params.id);
  if (!lead) return res.status(404).json({ message: 'Lead not found' });
  if (!isOwner(lead, req.user)) return res.status(403).json({ message: 'You can only delete your own leads' });
  await lead.deleteOne();
  await deletePhotos(lead.photos.map((p) => p.publicId));
  res.json({ ok: true });
});

export default router;
