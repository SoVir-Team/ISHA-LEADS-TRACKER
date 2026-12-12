// The reminder scheduler and the first request both connect at startup.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.USE_MEMORY_DB = '1';
delete process.env.SEED_ADMIN_EMAIL;

const { connectDB } = await import('./db.js');
const { default: mongoose } = await import('mongoose');

after(async () => {
  await mongoose.disconnect();
  process.exit(0); // the memory server keeps the event loop alive
});

test('connecting twice at the same moment shares one connection', async () => {
  const [a, b] = await Promise.all([connectDB(), connectDB()]);
  assert.equal(a, b);
});
