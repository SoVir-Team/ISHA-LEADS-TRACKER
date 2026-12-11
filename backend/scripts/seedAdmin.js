// Creates the first admin account from SEED_ADMIN_* values in .env.  Usage: npm run seed
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../src/db.js';
import User from '../src/models/User.js';

const { SEED_ADMIN_NAME = 'Admin', SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } = process.env;
if (!SEED_ADMIN_EMAIL || !SEED_ADMIN_PASSWORD) {
  console.error('Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in .env first');
  process.exit(1);
}

await connectDB();
const email = SEED_ADMIN_EMAIL.toLowerCase();
const existing = await User.findOne({ email });
if (existing) {
  console.log(`User ${email} already exists (role: ${existing.role}). Nothing changed.`);
} else {
  await User.create({
    name: SEED_ADMIN_NAME,
    email,
    passwordHash: await bcrypt.hash(SEED_ADMIN_PASSWORD, 10),
    role: 'admin',
  });
  console.log(`Admin ${email} created. You can now log in with it.`);
}
await mongoose.disconnect();
