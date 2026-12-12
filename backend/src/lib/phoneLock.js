import PhoneLock from '../models/PhoneLock.js';

const STALE_MS = 10_000; // a save takes well under this; older means the holder crashed
const WAIT_MS = 100;
const TRIES = 150;

// Runs fn while holding the lock for this key (a phone number, or e.g. templates:<user>), so two
// saves can't both pass the same check: the duplicate-number check, or a count limit.
export async function withPhoneLock(phone, fn) {
  for (let i = 0; ; i++) {
    try {
      await PhoneLock.create({ _id: phone });
      break;
    } catch (err) {
      if (err.code !== 11000 || i >= TRIES) throw err;
      await PhoneLock.deleteOne({ _id: phone, createdAt: { $lt: new Date(Date.now() - STALE_MS) } });
      await new Promise((r) => setTimeout(r, WAIT_MS));
    }
  }
  try {
    return await fn();
  } finally {
    await PhoneLock.deleteOne({ _id: phone });
  }
}
