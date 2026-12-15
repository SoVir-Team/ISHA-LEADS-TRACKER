// Date ranges on lists and exports, on a throwaway in-memory MongoDB. Run with: npm test
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

process.env.USE_MEMORY_DB = '1';
process.env.JWT_SECRET = 'test-secret';
delete process.env.SEED_ADMIN_EMAIL;

const { default: app } = await import('../app.js');
const { connectDB } = await import('../db.js');
const { default: User } = await import('../models/User.js');
const { default: Lead } = await import('../models/Lead.js');
const { default: ExportLog } = await import('../models/ExportLog.js');
const { signToken } = await import('../middleware/auth.js');
const { default: mongoose } = await import('mongoose');

let server, base;
const tokens = {};

async function call(who, method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(who && { Authorization: `Bearer ${tokens[who]}` }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}
const exportAs = (who, body) => call(who, 'POST', '/leads/export', { format: 'xlsx', scope: 'mine', ...body });
const names = (r) => r.body.items.map((l) => l.ownerName).sort();

let phone = 9200000001;
const lead = (by, ownerName, day) => ({
  ownerName, phone: String(phone++), address: '1, MG Road, Udupi', area: 'Udupi', status: 'Interested', createdBy: by._id,
  createdAt: new Date(`${day}T10:00:00+05:30`),
});

before(async () => {
  await connectDB();
  const [admin, ravi, priya] = await User.create([
    { name: 'Boss', email: 'boss@d.local', passwordHash: 'x', role: 'admin' },
    { name: 'Ravi', email: 'ravi@d.local', passwordHash: 'x', role: 'staff' },
    { name: 'Priya', email: 'priya@d.local', passwordHash: 'x', role: 'staff', canViewAll: true },
  ]);
  for (const [k, u] of Object.entries({ admin, ravi, priya })) tokens[k] = signToken(u);
  await Lead.create([
    lead(ravi, 'Asha', '2026-12-01'), lead(ravi, 'Bhat', '2026-12-05'), lead(ravi, 'Chitra', '2026-12-31'),
    lead(ravi, 'Old', '2026-09-01'), lead(priya, 'Dev', '2026-12-05'), lead(admin, 'Eesha', '2026-06-01'),
  ]);
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});

beforeEach(async () => { await ExportLog.deleteMany({}); });

after(async () => {
  server?.close();
  await mongoose.disconnect();
  process.exit(0);
});

test('My Leads can be narrowed to a date range, both ends included', async () => {
  const mine = (q) => call('ravi', 'GET', `/leads/mine?${new URLSearchParams(q)}`);
  assert.deepEqual((await mine({ from: '2026-12-02', to: '2026-12-30' })).body.items.map((l) => l.ownerName), ['Bhat']);
  assert.deepEqual((await mine({ from: '2026-12-01', to: '2026-12-01' })).body.items.map((l) => l.ownerName), ['Asha']);
  assert.equal((await mine({ from: '2026-12-31' })).body.total, 1);
  assert.equal((await mine({ to: '2026-12-01' })).body.total, 2); // Asha and Old
  assert.equal((await mine({})).body.total, 4);
});

test('a date that is not a date is ignored by the lists, never an error', async () => {
  for (const q of ['from=hello', 'to=2026-13-45', 'from[$gt]=x', 'from=2026-12-05&to=']) {
    const r = await call('ravi', 'GET', `/leads/mine?${q}`);
    assert.equal(r.status, 200, q);
  }
  assert.equal((await call('admin', 'GET', '/leads?from=hello')).status, 200);
});

test('staff must choose both dates before exporting their leads', async () => {
  for (const dates of [{}, { from: '2026-12-01' }, { to: '2026-12-31' }, { from: '', to: '' }]) {
    const r = await exportAs('ravi', dates);
    assert.equal(r.status, 400, JSON.stringify(dates));
    assert.match(r.body.message, /choose.*from.*to/i);
  }
  assert.equal(await ExportLog.countDocuments(), 0, 'a refused export is not recorded');
});

test('staff can export up to 31 days, counting both end days, and no more', async () => {
  const ok = await exportAs('ravi', { from: '2026-12-01', to: '2026-12-31' });
  assert.equal(ok.status, 200);
  assert.deepEqual(names(ok), ['Asha', 'Bhat', 'Chitra']);
  const long = await exportAs('ravi', { from: '2026-12-01', to: '2027-01-01' });
  assert.equal(long.status, 400);
  assert.match(long.body.message, /31 days/);
  assert.equal((await exportAs('ravi', { from: '2026-03-01', to: '2026-12-31' })).status, 400);
  assert.equal((await exportAs('ravi', { from: '2026-02-01', to: '2026-03-04' })).status, 400); // 32 days
});

test('the day count is not fooled by month lengths or leap years', async () => {
  assert.notEqual((await exportAs('ravi', { from: '2027-02-01', to: '2027-03-03' })).status, 400); // 31 days (404 = no leads, fine)
  assert.equal((await exportAs('ravi', { from: '2027-02-01', to: '2027-03-04' })).status, 400); // 32 days
  assert.notEqual((await exportAs('ravi', { from: '2028-02-01', to: '2028-03-02' })).status, 400); // 31 days, leap year
  assert.equal((await exportAs('ravi', { from: '2028-02-01', to: '2028-03-03' })).status, 400); // 32 days
});

test('a range that ends before it starts, or is not a date, is refused', async () => {
  assert.equal((await exportAs('ravi', { from: '2026-12-10', to: '2026-12-01' })).status, 400);
  for (const bad of ['2026-12-1', '12/01/2026', 'tomorrow', '2026-02-30', '2026-13-01']) {
    assert.equal((await exportAs('ravi', { from: bad, to: '2026-12-31' })).status, 400, bad);
  }
  assert.equal((await exportAs('ravi', { from: { $gt: '' }, to: '2026-12-31' })).status, 400);
});

test('the range narrows the file to the same leads as the list', async () => {
  const q = { from: '2026-12-02', to: '2026-12-30' };
  const list = await call('ravi', 'GET', `/leads/mine?${new URLSearchParams(q)}`);
  assert.deepEqual(names(await exportAs('ravi', q)), names(list));
});

test('the history records the range that was exported', async () => {
  await exportAs('ravi', { from: '2026-12-01', to: '2026-12-31' });
  const [log] = await ExportLog.find().lean();
  assert.deepEqual(log.filters, { from: '2026-12-01', to: '2026-12-31' });
});

test('admin can export any range, or none, from either list', async () => {
  assert.equal((await exportAs('admin', { scope: 'all' })).body.total, 6);
  assert.equal((await exportAs('admin', { scope: 'all', from: '2026-01-01', to: '2026-12-31' })).body.total, 6);
  assert.deepEqual(names(await exportAs('admin', { scope: 'mine' })), ['Eesha']);
  assert.equal((await exportAs('admin', { scope: 'mine', from: '2026-01-01', to: '2026-12-31' })).status, 200);
  assert.equal((await exportAs('admin', { scope: 'all', from: '2026-12-10', to: '2026-12-01' })).status, 400);
});

test('staff allowed to view everyone still cannot take the whole team out, and still need dates for their own', async () => {
  assert.equal((await exportAs('priya', { scope: 'all', from: '2026-12-01', to: '2026-12-31' })).status, 403);
  assert.equal((await exportAs('priya', { scope: 'mine' })).status, 400);
  assert.deepEqual(names(await exportAs('priya', { scope: 'mine', from: '2026-12-01', to: '2026-12-31' })), ['Dev']);
});
