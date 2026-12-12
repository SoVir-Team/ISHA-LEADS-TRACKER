// Leads saved as "Follow-up", before there were three follow-up stages, become "1st Follow-up".
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

const server = await MongoMemoryServer.create();
process.env.MONGODB_URI = server.getUri();
delete process.env.USE_MEMORY_DB;

after(async () => {
  await mongoose.disconnect();
  await server.stop();
});

test('connecting converts old Follow-up leads, including binned ones, and nothing else', async () => {
  const old = new Date('2026-01-01');
  const other = await mongoose.createConnection(process.env.MONGODB_URI, { dbName: 'isha_leads' }).asPromise();
  await other.collection('leads').insertMany([
    { ownerName: 'A', status: 'Follow-up', updatedAt: old },
    { ownerName: 'B', status: 'Follow-up', updatedAt: old, deletedAt: old },
    { ownerName: 'C', status: 'Interested', updatedAt: old },
  ]);
  await other.close();

  const { connectDB } = await import('./db.js');
  await connectDB();
  const leads = await mongoose.connection.collection('leads').find().sort({ ownerName: 1 }).toArray();
  assert.deepEqual(leads.map((l) => l.status), ['1st Follow-up', '1st Follow-up', 'Interested']);
  assert.ok(leads.every((l) => l.updatedAt.getTime() === old.getTime()), 'not counted as an edit');
});
