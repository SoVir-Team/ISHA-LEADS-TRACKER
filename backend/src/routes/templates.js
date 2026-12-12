import { Router } from 'express';
import mongoose from 'mongoose';
import Template, { BODY_MAX, MAX_TEMPLATES, TITLE_MAX } from '../models/Template.js';
import { LEAD_STATUSES } from '../models/Lead.js';
import { withPhoneLock } from '../lib/phoneLock.js';

const router = Router(); // every query is limited to req.user
const FIELDS = 'title body status';
const notFound = (res) => res.status(404).json({ message: 'Message not found' });

// Reads the fields that were sent. On create all three are read, so missing ones are caught.
function readInput(body, all) {
  const data = {};
  if (all || body?.title !== undefined) {
    data.title = String(body?.title ?? '').trim();
    if (!data.title) return { error: 'Give the message a title' };
    if (data.title.length > TITLE_MAX) return { error: `The title can be at most ${TITLE_MAX} characters` };
  }
  if (all || body?.body !== undefined) {
    // Kept as typed (line breaks, emoji); only blank lines around it are dropped.
    data.body = String(body?.body ?? '').replace(/^\s*\n|\s+$/g, '');
    if (!data.body.trim()) return { error: 'Write the message' };
    if (data.body.length > BODY_MAX) return { error: `The message can be at most ${BODY_MAX} characters` };
  }
  if (all || body?.status !== undefined) {
    data.status = String(body?.status ?? '');
    if (data.status && !LEAD_STATUSES.includes(data.status)) return { error: 'Choose a status from the list' };
  }
  return { data };
}

router.get('/', async (req, res) => {
  const templates = await Template.find({ user: req.user._id }).sort({ createdAt: 1 }).select(FIELDS).lean();
  res.json({ templates });
});

router.post('/', async (req, res) => {
  const { data, error } = readInput(req.body, true);
  if (error) return res.status(400).json({ message: error });
  // The lock makes count-then-create one step, across both API copies. It is let go before replying.
  const template = await withPhoneLock(`templates:${req.user._id}`, async () => {
    if ((await Template.countDocuments({ user: req.user._id })) >= MAX_TEMPLATES) return null;
    const { _id } = await Template.create({ ...data, user: req.user._id });
    return { _id, ...data };
  });
  if (!template) return res.status(400).json({ message: `You can save up to ${MAX_TEMPLATES} messages. Delete one to add another.` });
  res.status(201).json({ template });
});

router.patch('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
  const { data, error } = readInput(req.body, false);
  if (error) return res.status(400).json({ message: error });
  const template = await Template.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, data, { returnDocument: 'after' })
    .select(FIELDS).lean();
  if (!template) return notFound(res);
  res.json({ template });
});

router.delete('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
  const { deletedCount } = await Template.deleteOne({ _id: req.params.id, user: req.user._id });
  if (!deletedCount) return notFound(res);
  res.json({ ok: true });
});

export default router;
