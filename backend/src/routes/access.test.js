// Who may see other people's leads: admins always, staff only when the admin switches it on.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

process.env.USE_MEMORY_DB = '1';
process.env.JWT_SECRET = 'test-secret';
delete process.env.SEED_ADMIN_EMAIL;

const { default: app } = await import('../app.js');
const { connectDB } = await import('../db.js');
const { default: User } = await import('../models/User.js');
const { default: Lead } = await import('../models/Lead.js');
const { signToken } = await import('../middleware/auth.js');
const { default: PushSubscription } = await import('../models/PushSubscription.js');
const { sendDueReminders } = await import('../lib/reminderScheduler.js');
const { default: mongoose } = await import('mongoose');

const DENIED = "You are not authorised to view other staff's leads. Contact admin for permission.";
let server, base, admin, ravi, priya, mine, theirs;
const tokens = {};

async function call(who, method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokens[who]}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}
const allow = (value = true) => call('admin', 'PATCH', `/users/${ravi._id}`, { canViewAll: value });
const lead = (createdBy, ownerName, phone, area = 'Udupi') => Lead.create({ ownerName, phone, address: '1, MG Road', area, status: 'Interested', createdBy: createdBy._id });

before(async () => {
  await connectDB();
  [admin, ravi, priya] = await User.create([
    { name: 'Boss', email: 'boss@a.local', passwordHash: 'x', role: 'admin' },
    { name: 'Ravi', email: 'ravi@a.local', passwordHash: 'x', role: 'staff' },
    { name: 'Priya', email: 'priya@a.local', passwordHash: 'x', role: 'staff' },
  ]);
  for (const [k, u] of Object.entries({ admin, ravi, priya })) tokens[k] = signToken(u);
  mine = await lead(ravi, 'Ravi Client', '9200000001');
  theirs = await lead(priya, 'Priya Client', '9200000002', 'Manipal');
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});

beforeEach(async () => { await User.updateOne({ _id: ravi._id }, { canViewAll: false }); });

after(async () => {
  server?.close();
  await mongoose.disconnect();
  process.exit(0); // the memory server keeps the event loop alive
});

test('staff start without permission: no team list, numbers or staff names', async () => {
  for (const path of ['/leads', '/leads?search=Priya', '/leads/stats', '/leads/staff']) {
    const r = await call('ravi', 'GET', path);
    assert.equal(r.status, 403, path);
    assert.equal(r.body.message, DENIED, path);
  }
});

test("without permission a colleague's lead can't be opened by its link, but your own can", async () => {
  const r = await call('ravi', 'GET', `/leads/${theirs._id}`);
  assert.equal(r.status, 403);
  assert.equal(r.body.message, DENIED);
  assert.ok(!JSON.stringify(r.body).includes('Priya Client'));
  assert.equal((await call('ravi', 'GET', `/leads/${mine._id}`)).status, 200);
  assert.equal((await call('ravi', 'GET', '/leads/mine')).body.total, 1);
});

test('area suggestions still work without permission, with no team counts', async () => {
  const r = await call('ravi', 'GET', '/leads/areas');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.areas.map((a) => a.area).sort(), ['Manipal', 'Udupi']);
  assert.ok(r.body.areas.every((a) => !('count' in a)));
  const own = await call('ravi', 'GET', '/leads/areas?mine=1');
  assert.deepEqual(own.body.areas, [{ area: 'Udupi', count: 1 }]);
});

test("a duplicate number says who added it, without pointing staff to a lead they can't open", async () => {
  const body = { ownerName: 'X', phone: theirs.phone, address: 'y', area: 'Udupi', status: 'Interested' };
  const r = await call('ravi', 'POST', '/leads', body);
  assert.equal(r.status, 409);
  assert.match(r.body.message, /added by Priya/);
  assert.equal(r.body.existingId, undefined);
  assert.equal(String((await call('admin', 'POST', '/leads', body)).body.existingId), String(theirs._id));
  const own = await call('ravi', 'POST', '/leads', { ...body, phone: mine.phone });
  assert.equal(String(own.body.existingId), String(mine._id));
});

test('the admin switches viewing on and off, and it applies at once', async () => {
  const on = await allow();
  assert.equal(on.status, 200);
  assert.equal(on.body.user.canViewAll, true);
  assert.equal((await call('ravi', 'GET', '/auth/me')).body.user.canViewAll, true);
  assert.equal((await call('ravi', 'GET', '/leads')).body.total, 2);
  assert.equal((await call('ravi', 'GET', `/leads/${theirs._id}`)).status, 200);
  assert.equal((await call('ravi', 'GET', '/leads/stats')).body.total, 2);
  await allow(false);
  assert.equal((await call('ravi', 'GET', '/leads')).status, 403);
});

test("permission to view is not permission to change or export other people's leads", async () => {
  await allow();
  const body = { ownerName: 'Changed', phone: theirs.phone, address: 'y', area: 'Udupi', status: 'Interested' };
  assert.equal((await call('ravi', 'PUT', `/leads/${theirs._id}`, body)).status, 403);
  assert.equal((await call('ravi', 'DELETE', `/leads/${theirs._id}`)).status, 403);
  const all = await call('ravi', 'POST', '/leads/export', { scope: 'all', format: 'xlsx' });
  assert.equal(all.status, 403);
  const own = await call('ravi', 'POST', '/leads/export', { scope: 'mine', format: 'xlsx', from: new Date(Date.now() - 5 * 864e5).toISOString().slice(0, 10), to: new Date(Date.now() + 864e5).toISOString().slice(0, 10) });
  assert.deepEqual(own.body.items.map((l) => l.ownerName), ['Ravi Client']);
  assert.equal((await call('admin', 'POST', '/leads/export', { scope: 'all', format: 'xlsx' })).body.total, 2);
});

test('only the admin can change the switch, and only with true or false', async () => {
  assert.equal((await call('ravi', 'PATCH', `/users/${ravi._id}`, { canViewAll: true })).status, 403);
  await call('admin', 'PATCH', `/users/${ravi._id}`, { canViewAll: 'yes' });
  assert.equal((await User.findById(ravi._id)).canViewAll, false);
});

test('reminders never show a client you can no longer open, on screen or in the notification', async () => {
  const due = () => new Date(Date.now() + 60_000).toISOString();
  const onTheirs = () => call('ravi', 'POST', '/reminders', { leadId: String(theirs._id), note: 'Call back', dueAt: due() });
  assert.equal((await onTheirs()).status, 404);
  await allow();
  assert.equal((await onTheirs()).status, 201);
  assert.equal((await call('ravi', 'GET', '/reminders')).body.upcoming[0].lead.ownerName, 'Priya Client');

  await allow(false);
  const list = await call('ravi', 'GET', '/reminders');
  assert.equal(list.body.upcoming[0].lead, null);
  assert.equal(list.body.upcoming[0].note, 'Call back');
  assert.ok(!JSON.stringify(list.body).includes('Priya Client'));

  await PushSubscription.create({ user: ravi._id, endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'a', auth: 'b' } });
  const sent = [];
  await sendDueReminders(async (phone, payload) => sent.push(payload), new Date(Date.now() + 120_000));
  assert.deepEqual(sent.map((p) => [p.body, p.url]), [['Call back', '/reminders/']]);
});

test('by default no staff member can view others: accounts from before the switch, and new ones', async () => {
  // An account saved before the switch existed has no such field in the database.
  await User.collection.insertOne({ name: 'Old', email: 'old@a.local', passwordHash: 'x', role: 'staff', isActive: true });
  tokens.old = signToken(await User.findOne({ email: 'old@a.local' }));
  assert.equal((await call('old', 'GET', '/leads')).status, 403);
  assert.equal((await call('old', 'GET', `/leads/${theirs._id}`)).status, 403);
  assert.equal((await call('old', 'GET', '/auth/me')).body.user.canViewAll, false);

  // Adding someone can't switch it on, even if the request asks for it.
  const added = await call('admin', 'POST', '/users', { name: 'New', email: 'new@a.local', password: 'secret1', canViewAll: true });
  assert.equal(added.status, 201);
  assert.equal(added.body.user.canViewAll, false);
});
