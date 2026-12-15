// Lead export and export history, on a throwaway in-memory MongoDB. Run with: npm test
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

process.env.USE_MEMORY_DB = '1';
process.env.JWT_SECRET = 'test-secret';
delete process.env.SEED_ADMIN_EMAIL;

const { default: app } = await import('../app.js');
const { connectDB } = await import('../db.js');
const { default: User } = await import('../models/User.js');
const { default: Lead } = await import('../models/Lead.js');
const { default: ExportLog, EXPORT_MAX, EXPORTS_PER_WINDOW } = await import('../models/ExportLog.js');
const { signToken } = await import('../middleware/auth.js');
const { default: mongoose } = await import('mongoose');

let server, base, admin, ravi, priya;
const tokens = {};

async function call(who, method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(who && { Authorization: `Bearer ${tokens[who]}` }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}
const exportAs = (who, body) => call(who, 'POST', '/leads/export', { format: 'xlsx', scope: 'all', ...body });
// Staff must choose dates (at most 31 days) to export their own leads.
const DEC = { from: '2026-12-01', to: '2026-12-31' };
const names = (r) => r.body.items.map((l) => l.ownerName).sort();

let nextPhone = 9100000001;
const make = (createdBy, o = {}) => ({
  ownerName: 'Owner', phone: String(nextPhone++), address: '1, MG Road, Udupi', area: 'Udupi', status: 'Interested', createdBy: createdBy._id, ...o,
});

before(async () => {
  await connectDB();
  [admin, ravi, priya] = await User.create([
    { name: 'Boss', email: 'boss@e.local', passwordHash: 'x', role: 'admin' },
    { name: 'Ravi', email: 'ravi@e.local', passwordHash: 'x', role: 'staff' },
    { name: 'Priya', email: 'priya@e.local', passwordHash: 'x', role: 'staff' },
  ]);
  for (const [k, u] of Object.entries({ admin, ravi, priya })) tokens[k] = signToken(u);
  await Lead.create([
    make(ravi, { ownerName: 'Asha', area: 'Udupi', status: 'Interested', remarks: 'Call after 5', createdAt: new Date('2026-12-01T10:00:00+05:30') }),
    make(ravi, { ownerName: 'Bhat', area: 'Kundapura', status: '1st Follow-up', address: '2, Beach Road, Kundapura', createdAt: new Date('2026-12-05T10:00:00+05:30') }),
    make(priya, { ownerName: 'Chitra', area: 'Kundapura', status: '2nd Follow-up', createdAt: new Date('2026-12-10T10:00:00+05:30') }),
    make(priya, { ownerName: 'Binned', area: 'Udupi', deletedAt: new Date() }),
  ]);
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});

beforeEach(async () => { await ExportLog.deleteMany({}); });

after(async () => {
  server?.close();
  await mongoose.disconnect();
  process.exit(0); // the memory server keeps the event loop alive
});

test('signed-out people cannot export or read the history', async () => {
  assert.equal((await exportAs(null)).status, 401);
  assert.equal((await call(null, 'GET', '/exports')).status, 401);
});

test('all exports every live lead, newest first, without Bin leads or staff emails', async () => {
  const r = await exportAs('admin');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.items.map((l) => l.ownerName), ['Chitra', 'Bhat', 'Asha']);
  assert.equal(r.body.total, 3);
  assert.equal(r.body.exportedBy, 'Boss');
  assert.ok(!Number.isNaN(Date.parse(r.body.exportedAt)));
  assert.deepEqual(Object.keys(r.body.items[0].createdBy), ['_id', 'name']);
  assert.equal(r.body.items[2].remarks, 'Call after 5');
});

test('mine is only your own leads, whatever staff value is sent', async () => {
  assert.deepEqual(names(await exportAs('ravi', { scope: 'mine', ...DEC })), ['Asha', 'Bhat']);
  assert.deepEqual(names(await exportAs('ravi', { scope: 'mine', ...DEC, staff: String(priya._id) })), ['Asha', 'Bhat']);
});

test('export returns the same leads as the list for each filter, alone and combined', async () => {
  const cases = [
    { search: 'kunda' },
    { status: 'Follow-up' },
    { status: '1st Follow-up' },
    { area: 'kundapura' },
    { staff: 'PRIYA' },
    { from: '2026-12-05' },
    { to: '2026-12-05' },
    { from: '2026-12-02', to: '2026-12-09' },
    { area: 'Kundapura', status: 'Follow-up', staff: 'PRIYA', from: '2026-12-01', to: '2026-12-31' },
  ];
  for (const raw of cases) {
    const filters = { ...raw, ...(raw.staff && { staff: String(priya._id) }) };
    await ExportLog.deleteMany({});
    const list = await call('admin', 'GET', `/leads?${new URLSearchParams(filters)}`);
    assert.deepEqual(names(await exportAs('admin', filters)), names(list), JSON.stringify(raw));
  }
  const mineList = await call('ravi', 'GET', '/leads/mine?status=Follow-up&area=Kundapura&search=beach&from=2026-12-01&to=2026-12-31');
  assert.deepEqual(names(await exportAs('ravi', { scope: 'mine', ...DEC, status: 'Follow-up', area: 'Kundapura', search: 'beach' })), names(mineList));
});

test('bad input is refused, and query objects never reach the database', async () => {
  assert.equal((await exportAs('admin', { scope: 'everything' })).status, 400);
  assert.equal((await exportAs('admin', { format: 'csv' })).status, 400);
  assert.equal((await exportAs('admin', { from: 'yesterday' })).status, 400);
  assert.equal((await exportAs('admin', { to: '2026-13-45' })).status, 400);
  const r = await exportAs('admin', { status: { $ne: null }, staff: { $ne: null }, area: { $ne: 'x' }, search: ['a', 'b'] });
  assert.ok([200, 404].includes(r.status), String(r.status));
  assert.equal(await ExportLog.countDocuments({ 'filters.status': { $type: 'object' } }), 0);
});

test('nothing to export is a 404, and leaves no record', async () => {
  const r = await exportAs('admin', { search: 'nobody-by-this-name' });
  assert.equal(r.status, 404);
  assert.equal(await ExportLog.countDocuments(), 0);
});

test('one record per successful export, with filters and count but no lead data', async () => {
  await exportAs('admin', { format: 'pdf', area: 'Kundapura', search: '' });
  const [log, ...more] = await ExportLog.find().lean();
  assert.equal(more.length, 0);
  assert.equal(log.userName, 'Boss');
  assert.equal(String(log.user), String(admin._id));
  assert.equal(log.scope, 'all');
  assert.equal(log.format, 'pdf');
  assert.deepEqual(log.filters, { area: 'Kundapura' });
  assert.equal(log.count, 2);
  assert.ok(!JSON.stringify(log).includes('Chitra'));
});

test('the record names the staff member an export was filtered by, never a name from the request', async () => {
  await exportAs('admin', { staff: String(priya._id), staffName: 'Someone else' });
  assert.equal((await ExportLog.findOne().lean()).filters.staffName, 'Priya');
});

test(`more than ${10} exports in the window is refused`, async () => {
  assert.equal(EXPORTS_PER_WINDOW, 10);
  for (let i = 0; i < EXPORTS_PER_WINDOW; i++) assert.equal((await exportAs('ravi', { scope: 'mine', ...DEC })).status, 200);
  assert.equal((await exportAs('ravi', { scope: 'mine', ...DEC })).status, 429);
  assert.equal((await exportAs('priya', { scope: 'mine', ...DEC })).status, 200);
  assert.equal(await ExportLog.countDocuments({ user: ravi._id }), EXPORTS_PER_WINDOW);
});

test('requests sent all at once cannot slip past the limit', async () => {
  const results = await Promise.all(Array.from({ length: 16 }, () => exportAs('ravi', { scope: 'mine', ...DEC })));
  assert.equal(results.filter((r) => r.status === 200).length, EXPORTS_PER_WINDOW);
  assert.equal(await ExportLog.countDocuments({ user: ravi._id }), EXPORTS_PER_WINDOW);
});

test('history is for the admin only, newest first, 20 to a page', async () => {
  assert.equal((await call('ravi', 'GET', '/exports')).status, 403);
  await ExportLog.create(Array.from({ length: 23 }, (_, i) => ({
    user: ravi._id, userName: 'Ravi', scope: 'all', format: 'xlsx', count: i, createdAt: new Date(Date.UTC(2026, 11, 1, 0, i)),
  })));
  const one = await call('admin', 'GET', '/exports');
  assert.equal(one.status, 200);
  assert.deepEqual([one.body.total, one.body.page, one.body.pages, one.body.items.length], [23, 1, 2, 20]);
  assert.equal(one.body.items[0].count, 22);
  assert.equal((await call('admin', 'GET', '/exports?page=2')).body.items.length, 3);
});

// Last: it fills the database.
test(`more than the maximum is refused rather than cut short`, async () => {
  assert.equal(EXPORT_MAX, 1000);
  await Lead.insertMany(Array.from({ length: EXPORT_MAX }, () => make(admin, { area: 'Manipal' })));
  assert.equal((await exportAs('admin', { area: 'Manipal' })).status, 200);
  const r = await exportAs('admin');
  assert.equal(r.status, 413);
  assert.match(r.body.message, /Narrow the filters/);
});
