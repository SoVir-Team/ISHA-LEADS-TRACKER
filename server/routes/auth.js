import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = Router();

router.post('/login', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });

  const user = await User.findOne({ email }).select('+passwordHash');
  const ok = user && user.isActive && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) return res.status(401).json({ message: 'Wrong email or password' });

  res.json({ token: signToken(user), user: user.toPublic() });
});

// Called when the app opens. Returns a fresh 7-day token, so regular users stay logged in.
router.get('/me', requireAuth, (req, res) => res.json({ token: signToken(req.user), user: req.user.toPublic() }));

export default router;
