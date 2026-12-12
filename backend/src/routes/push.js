import { Router } from 'express';
import PushSubscription from '../models/PushSubscription.js';
import { isPushEndpoint } from '../lib/pushEndpoint.js';

const router = Router();
const MAX_PHONES = 10;

// The public half of the server's push key. null means notifications aren't set up.
router.get('/key', (req, res) => res.json({ key: process.env.VAPID_PUBLIC_KEY || null }));

router.post('/subscribe', async (req, res) => {
  const { endpoint, keys } = req.body || {};
  const ok = isPushEndpoint(endpoint) && typeof keys?.p256dh === 'string' && typeof keys?.auth === 'string'
    && keys.p256dh && keys.auth && keys.p256dh.length <= 200 && keys.auth.length <= 100;
  if (!ok) return res.status(400).json({ message: "This phone can't receive notifications" });

  // One phone, one person: whoever signed in on it last.
  await PushSubscription.updateOne(
    { endpoint },
    { $set: { user: req.user._id, keys: { p256dh: keys.p256dh, auth: keys.auth } } },
    { upsert: true }
  );
  const extra = await PushSubscription.find({ user: req.user._id }).sort({ updatedAt: -1 }).skip(MAX_PHONES).select('_id').lean();
  if (extra.length) await PushSubscription.deleteMany({ _id: { $in: extra.map((s) => s._id) } });
  res.json({ ok: true });
});

router.post('/unsubscribe', async (req, res) => {
  await PushSubscription.deleteOne({ endpoint: String(req.body?.endpoint || ''), user: req.user._id });
  res.json({ ok: true });
});

export default router;
