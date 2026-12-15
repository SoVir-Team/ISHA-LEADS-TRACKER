import { Router } from 'express';
import mongoose from 'mongoose';
import Reminder, { NOTE_MAX } from '../models/Reminder.js';
import Lead from '../models/Lead.js';
import { canView } from '../lib/leadRules.js';

const router = Router(); // every query is limited to req.user
export const MAX_WAITING = 100;
const YEAR_MS = 366 * 24 * 60 * 60 * 1000;
const PAST_SHOWN = 50;

const notFound = (res) => res.status(404).json({ message: 'Reminder not found' });
const withLead = { path: 'lead', select: 'ownerName deletedAt createdBy' };
// A colleague's client is left off once the person may no longer open that lead; their own note stays.
const hideLead = (user) => (r) => {
  if (!r.lead) return r;
  const { createdBy, ...lead } = r.lead;
  return { ...r, lead: canView({ createdBy }, user) ? lead : null };
};

function readNote(value) {
  const note = String(value ?? '').trim();
  if (!note) return { error: 'Write what to remind you about' };
  if (note.length > NOTE_MAX) return { error: `The note can be at most ${NOTE_MAX} characters` };
  return { note };
}

function readDueAt(value) {
  const dueAt = new Date(typeof value === 'string' ? value : NaN);
  if (Number.isNaN(dueAt.getTime())) return { error: 'Choose a time' };
  if (dueAt.getTime() <= Date.now()) return { error: 'Choose a time that is still ahead' };
  if (dueAt.getTime() > Date.now() + YEAR_MS) return { error: 'Choose a time within a year' };
  return { dueAt };
}

router.get('/', async (req, res) => {
  const mine = { user: req.user._id };
  const [upcoming, past] = await Promise.all([
    Reminder.find({ ...mine, done: false, sentAt: null }).sort({ dueAt: 1 }).populate(withLead).lean(),
    Reminder.find({ ...mine, $or: [{ done: true }, { sentAt: { $ne: null } }] })
      .sort({ dueAt: -1 }).limit(PAST_SHOWN).populate(withLead).lean(),
  ]);
  res.json({ upcoming: upcoming.map(hideLead(req.user)), past: past.map(hideLead(req.user)) });
});

router.post('/', async (req, res) => {
  const { note, error: noteError } = readNote(req.body?.note);
  if (noteError) return res.status(400).json({ message: noteError });
  const { dueAt, error: timeError } = readDueAt(req.body?.dueAt);
  if (timeError) return res.status(400).json({ message: timeError });

  let lead = null;
  if (req.body?.leadId) {
    if (mongoose.isValidObjectId(req.body.leadId)) lead = await Lead.findOne({ _id: req.body.leadId, deletedAt: null }).select('_id createdBy').lean();
    if (!lead || !canView(lead, req.user)) return res.status(404).json({ message: 'Lead not found' });
  }
  if ((await Reminder.countDocuments({ user: req.user._id, done: false, sentAt: null })) >= MAX_WAITING) {
    return res.status(400).json({ message: `You already have ${MAX_WAITING} reminders waiting. Delete some first.` });
  }
  const reminder = await Reminder.create({ user: req.user._id, lead: lead?._id ?? null, note, dueAt });
  res.status(201).json({ reminder });
});

// Change the note or time (a new time makes it wait again), or mark it done.
router.patch('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
  const reminder = await Reminder.findOne({ _id: req.params.id, user: req.user._id });
  if (!reminder) return notFound(res);

  if (req.body?.note !== undefined) {
    const { note, error } = readNote(req.body.note);
    if (error) return res.status(400).json({ message: error });
    reminder.note = note;
  }
  if (req.body?.dueAt !== undefined) {
    const { dueAt, error } = readDueAt(req.body.dueAt);
    if (error) return res.status(400).json({ message: error });
    Object.assign(reminder, { dueAt, done: false, sentAt: null, claimedAt: null, attempts: 0 });
  }
  if (typeof req.body?.done === 'boolean') reminder.done = req.body.done;
  await reminder.save();
  res.json({ reminder });
});

router.delete('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
  const { deletedCount } = await Reminder.deleteOne({ _id: req.params.id, user: req.user._id });
  if (!deletedCount) return notFound(res);
  res.json({ ok: true });
});

export default router;
