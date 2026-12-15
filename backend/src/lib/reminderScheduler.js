import Reminder from '../models/Reminder.js';
import PushSubscription from '../models/PushSubscription.js';
import User from '../models/User.js';
import Lead from '../models/Lead.js';
import { canView } from './leadRules.js';

export const MAX_ATTEMPTS = 5;
const RETRY_AFTER_MS = 60_000; // also frees a reminder whose sender crashed mid-send
const PER_RUN = 200;

// Takes one due reminder. The update is atomic, so two API copies never take the same one.
const claim = (now) =>
  Reminder.findOneAndUpdate(
    {
      done: false,
      sentAt: null,
      dueAt: { $lte: now },
      $or: [{ claimedAt: null }, { claimedAt: { $lte: new Date(now.getTime() - RETRY_AFTER_MS) } }],
    },
    { $set: { claimedAt: now }, $inc: { attempts: 1 } },
    { sort: { dueAt: 1 }, returnDocument: 'after' }
  ).lean();

// Only if nobody has rescheduled it while it was being sent.
const finish = (reminder, now) => Reminder.updateOne({ _id: reminder._id, claimedAt: reminder.claimedAt }, { $set: { sentAt: now } });

async function deliver(reminder, send, now) {
  const user = await User.findById(reminder.user).select('isActive role canViewAll').lean();
  if (!user?.isActive) return finish(reminder, now);
  let lead = reminder.lead && (await Lead.findById(reminder.lead).select('ownerName deletedAt createdBy').lean());
  if (reminder.lead && (!lead || lead.deletedAt)) return finish(reminder, now);
  if (lead && !canView(lead, user)) lead = null; // still remind them, without the colleague's client

  const phones = await PushSubscription.find({ user: reminder.user }).lean();
  const payload = {
    title: 'Isha · Reminder',
    body: lead ? `${lead.ownerName}: ${reminder.note}` : reminder.note,
    url: lead ? `/lead/?id=${lead._id}` : '/reminders/',
    tag: String(reminder._id),
  };
  const results = await Promise.allSettled(phones.map((p) => send(p, payload)));

  // 404 / 410: the push service no longer knows that phone.
  const gone = phones.filter((_, i) => [404, 410].includes(results[i].reason?.statusCode));
  if (gone.length) await PushSubscription.deleteMany({ _id: { $in: gone.map((p) => p._id) } });

  const delivered = results.some((r) => r.status === 'fulfilled');
  if (delivered || gone.length === phones.length) return finish(reminder, now);
  if (reminder.attempts >= MAX_ATTEMPTS) {
    console.error(`Reminder ${reminder._id} not delivered after ${MAX_ATTEMPTS} tries`);
    return finish(reminder, now);
  }
}

export async function sendDueReminders(send, now = new Date()) {
  for (let i = 0; i < PER_RUN; i++) {
    const reminder = await claim(now);
    if (!reminder) return;
    try {
      await deliver(reminder, send, now);
    } catch (err) {
      console.error('Sending a reminder failed:', err.message);
    }
  }
}

// Checks every 5 seconds, so a reminder goes out within seconds of its time. Each check is one
// indexed query per API copy. Reminders that came due while the server was down go out on the first run.
export function startReminderScheduler(send, connect, intervalMs = 5_000) {
  let busy = false;
  const tick = async () => {
    if (busy) return;
    busy = true;
    try {
      await connect();
      await sendDueReminders(send);
    } catch (err) {
      console.error('Reminder check failed:', err.message);
    } finally {
      busy = false;
    }
  };
  tick();
  const timer = setInterval(tick, intervalMs);
  return () => clearInterval(timer);
}
