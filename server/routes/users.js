import { Router } from 'express';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/User.js';

const router = Router(); // admin-only (guarded in app.js)

router.get('/', async (req, res) => {
  const users = await User.find().sort({ role: 1, name: 1 });
  res.json({ users: users.map((u) => u.toPublic()) });
});

router.post('/', async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!name) return res.status(400).json({ message: 'Name is required' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email' });
  if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });
  if (await User.exists({ email })) return res.status(409).json({ message: 'A user with this email already exists' });

  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 10), role: 'staff' });
  res.status(201).json({ user: user.toPublic() });
});

// Turn a staff account off/on (e.g. when someone leaves). Their leads stay.
router.patch('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'User not found' });
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  if (user.role === 'admin') return res.status(400).json({ message: 'Admin accounts cannot be changed here' });
  if (typeof req.body?.isActive === 'boolean') user.isActive = req.body.isActive;
  await user.save();
  res.json({ user: user.toPublic() });
});

export default router;
