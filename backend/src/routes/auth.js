import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import LoginAttempt from '../models/LoginAttempt.js';
import PushSubscription from '../models/PushSubscription.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = Router();

// Brute-force protection: too many wrong passwords → wait 15 minutes.
const MAX_FAILS_PER_EMAIL = 10; // guessing one account's password
const MAX_FAILS_PER_IP = 30; // trying many accounts from one device/network

// Trustworthy only because, on the VPS, every request must carry a valid Netlify
// signature (middleware/netlifySignature.js), so these headers were set by Netlify.
function clientIp(req) {
  return (
    req.headers['x-nf-client-connection-ip'] || // Netlify, and the Cloudflare forwarder
    String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    'unknown'
  );
}

router.post('/login', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });

  const emailKey = `email:${email}`;
  const ipKey = `ip:${clientIp(req)}`;
  const [emailFails, ipFails] = await Promise.all([
    LoginAttempt.countDocuments({ key: emailKey }),
    LoginAttempt.countDocuments({ key: ipKey }),
  ]);
  if (emailFails >= MAX_FAILS_PER_EMAIL || ipFails >= MAX_FAILS_PER_IP) {
    return res.status(429).json({ message: 'Too many wrong attempts. Please wait 15 minutes and try again.' });
  }

  const user = await User.findOne({ email }).select('+passwordHash');
  const ok = user && user.isActive && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) {
    await LoginAttempt.insertMany([{ key: emailKey }, { key: ipKey }]);
    return res.status(401).json({ message: 'Wrong email or password' });
  }

  await LoginAttempt.deleteMany({ key: emailKey });
  res.json({ token: signToken(user), user: user.toPublic() });
});

// Called when the app opens. Returns a fresh 7-day token, so regular users stay logged in.
router.get('/me', requireAuth, (req, res) => res.json({ token: signToken(req.user), user: req.user.toPublic() }));

// Any logged-in user can change their own password.
router.post('/change-password', requireAuth, async (req, res) => {
  const current = String(req.body?.currentPassword || '');
  const next = String(req.body?.newPassword || '');
  if (next.length < 6) return res.status(400).json({ message: 'New password must be at least 6 characters' });

  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!(await bcrypt.compare(current, user.passwordHash))) {
    return res.status(400).json({ message: 'Current password is wrong' });
  }
  if (await bcrypt.compare(next, user.passwordHash)) {
    return res.status(400).json({ message: 'New password must be different from the current one' });
  }

  user.passwordHash = await bcrypt.hash(next, 10);
  user.passwordChangedAt = new Date();
  await user.save();
  await PushSubscription.deleteMany({ user: user._id }); // this phone signs up again right after
  // Other phones are signed out; this one gets a fresh login.
  res.json({ token: signToken(user), message: 'Password changed' });
});

export default router;
