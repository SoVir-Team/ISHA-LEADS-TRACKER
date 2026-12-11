// Route tests on a throwaway in-memory MongoDB. Run with: npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.USE_MEMORY_DB = '1';
process.env.JWT_SECRET = 'test-secret';
delete process.env.SEED_ADMIN_EMAIL;
delete process.env.CLOUDINARY_CLOUD_NAME;

const { default: app } = await import('../app.js');
const { connectDB } = await import('../db.js');
const { default: User } = await import('../models/User.js');
const { default: Lead } = await import('../models/Lead.js');
const { signToken } = await import('../middleware/auth.js');
const { default: mongoose } = await import('mongoose');

let server, base, admin, ravi, priya;
const tokens = {};

async function call(who, method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokens[who]}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

const lead = (o = {}) => ({ ownerName: 'Test Owner', phone: '9876543210', address: '1, MG Road, Udupi', area: 'Udupi', status: 'Interested', ...o });

before(async () => {
  await connectDB();
  [admin, ravi, priya] = await User.create([
    { name: 'Boss', email: 'boss@t.local', passwordHash: 'x', role: 'admin' },
    { name: 'Ravi', email: 'ravi@t.local', passwordHash: 'x', role: 'staff' },
    { name: 'Priya', email: 'priya@t.local', passwordHash: 'x', role: 'staff' },
  ]);
  for (const [k, u] of Object.entries({ admin, ravi, priya })) tokens[k] = signToken(u);
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  server?.close();
  await mongoose.disconnect();
  process.exit(0); // the memory server keeps the event loop alive
});

test('area is required, tidied, and reuses an existing spelling', async () => {
  assert.equal((await call('ravi', 'POST', '/leads', lead({ area: '' }))).status, 400);
  const a = await call('ravi', 'POST', '/leads', lead({ area: '  manipal ' }));
  assert.equal(a.status, 201);
  assert.equal(a.body.lead.area, 'Manipal');
  await Lead.create({ ...lead({ area: 'MIT Campus' }), createdBy: priya._id });
  const b = await call('ravi', 'POST', '/leads', lead({ area: 'mit campus' }));
  assert.equal(b.body.lead.area, 'MIT Campus');
});

test('All Leads filters by area, including leads with no area', async () => {
  await Lead.create({ ...lead({ area: '' }), createdBy: ravi._id });
  const udupi = await call('ravi', 'POST', '/leads', lead({ area: 'Udupi' }));
  assert.equal(udupi.status, 201);
  const r = await call('admin', 'GET', '/leads?area=udupi');
  assert.ok(r.body.items.length >= 1);
  assert.ok(r.body.items.every((l) => l.area === 'Udupi'));
  const none = await call('admin', 'GET', '/leads?area=__none');
  assert.ok(none.body.items.length >= 1);
  assert.ok(none.body.items.every((l) => !l.area));
});

test('areas list: staff see their own counts, admin sees everyone', async () => {
  const mine = await call('ravi', 'GET', '/leads/areas');
  const all = await call('admin', 'GET', '/leads/areas');
  assert.equal(mine.status, 200);
  const mitAll = all.body.areas.find((a) => a.area === 'MIT Campus');
  const mitMine = mine.body.areas.find((a) => a.area === 'MIT Campus');
  assert.equal(mitAll.count, 2);
  assert.equal(mitMine.count, 1);
  assert.ok(all.body.areas.some((a) => a.area === '' && a.count >= 1), 'counts leads with no area');
});

test('My Leads filters by area', async () => {
  const r = await call('ravi', 'GET', '/leads/mine?area=Manipal');
  assert.ok(r.body.items.length >= 1);
  assert.ok(r.body.items.every((l) => l.area === 'Manipal'));
});

test('staff can delete their own lead, not someone else\'s', async () => {
  const mine = (await call('ravi', 'POST', '/leads', lead())).body.lead;
  const theirs = (await call('priya', 'POST', '/leads', lead())).body.lead;
  assert.equal((await call('ravi', 'DELETE', `/leads/${theirs._id}`)).status, 403);
  const d = await call('ravi', 'DELETE', `/leads/${mine._id}`);
  assert.equal(d.status, 200);
  assert.ok(d.body.undoUntil);
  const detail = await call('ravi', 'GET', `/leads/${theirs._id}`);
  assert.equal(detail.status, 403);
});

test('a deleted lead is hidden from lists, stats, areas and detail', async () => {
  const l = (await call('ravi', 'POST', '/leads', lead({ area: 'Hidden Town' }))).body.lead;
  const before = (await call('ravi', 'GET', '/leads/mine/stats')).body.total;
  await call('ravi', 'DELETE', `/leads/${l._id}`);
  assert.equal((await call('ravi', 'GET', '/leads/mine/stats')).body.total, before - 1);
  assert.equal((await call('ravi', 'GET', `/leads/${l._id}`)).status, 404);
  const mine = await call('ravi', 'GET', '/leads/mine?area=Hidden Town');
  assert.equal(mine.body.items.length, 0);
  const areas = await call('admin', 'GET', '/leads/areas');
  assert.ok(!areas.body.areas.some((a) => a.area === 'Hidden Town'));
  const all = await call('admin', 'GET', '/leads?area=Hidden Town');
  assert.equal(all.body.items.length, 0);
});

test('undo works within 10 minutes for the deleter, then only admin can restore', async () => {
  const l = (await call('ravi', 'POST', '/leads', lead())).body.lead;
  await call('ravi', 'DELETE', `/leads/${l._id}`);
  assert.equal((await call('priya', 'POST', `/leads/${l._id}/restore`)).status, 403);
  assert.equal((await call('ravi', 'POST', `/leads/${l._id}/restore`)).status, 200);
  assert.equal((await call('ravi', 'GET', `/leads/${l._id}`)).status, 200);

  await call('ravi', 'DELETE', `/leads/${l._id}`);
  await Lead.updateOne({ _id: l._id }, { deletedAt: new Date(Date.now() - 11 * 60 * 1000) });
  assert.equal((await call('ravi', 'POST', `/leads/${l._id}/restore`)).status, 403);
  assert.equal((await call('admin', 'POST', `/leads/${l._id}/restore`)).status, 200);
});

test('admin can delete any lead; the Bin lists it and can delete forever', async () => {
  const l = (await call('priya', 'POST', '/leads', lead({ ownerName: 'Bin Me' }))).body.lead;
  assert.equal((await call('admin', 'DELETE', `/leads/${l._id}`)).status, 200);
  assert.equal((await call('ravi', 'GET', '/leads/bin')).status, 403);
  const bin = await call('admin', 'GET', '/leads/bin');
  const row = bin.body.items.find((x) => x._id === l._id);
  assert.ok(row);
  assert.equal(row.deletedBy.name, 'Boss');
  assert.equal(row.createdBy.name, 'Priya');
  assert.equal((await call('ravi', 'DELETE', `/leads/${l._id}/permanent`)).status, 403);
  assert.equal((await call('admin', 'DELETE', `/leads/${l._id}/permanent`)).status, 200);
  assert.equal(await Lead.countDocuments({ _id: l._id }), 0);
});

test('opening the Bin removes leads deleted more than 30 days ago', async () => {
  const l = (await call('ravi', 'POST', '/leads', lead())).body.lead;
  await call('ravi', 'DELETE', `/leads/${l._id}`);
  await Lead.updateOne({ _id: l._id }, { deletedAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000) });
  await call('admin', 'GET', '/leads/bin');
  assert.equal(await Lead.countDocuments({ _id: l._id }), 0);
});

test('a deleted lead cannot be edited', async () => {
  const l = (await call('ravi', 'POST', '/leads', lead())).body.lead;
  await call('ravi', 'DELETE', `/leads/${l._id}`);
  assert.equal((await call('ravi', 'PUT', `/leads/${l._id}`, lead({ ownerName: 'Changed' }))).status, 404);
});
