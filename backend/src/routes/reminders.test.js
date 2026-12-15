// Reminders, push subscriptions and the sender. Run with: npm test
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

process.env.USE_MEMORY_DB = '1';
process.env.JWT_SECRET = 'test-secret';
process.env.VAPID_PUBLIC_KEY = 'test-public-key';
process.env.VAPID_PRIVATE_KEY = 'test-private-key';
delete process.env.SEED_ADMIN_EMAIL;

const { default: app } = await import('../app.js');
const { connectDB } = await import('../db.js');
const { default: User } = await import('../models/User.js');
const { default: Lead } = await import('../models/Lead.js');
const { default: Reminder } = await import('../models/Reminder.js');
const { default: PushSubscription } = await import('../models/PushSubscription.js');
const { sendDueReminders, startReminderScheduler, MAX_ATTEMPTS } = await import('../lib/reminderScheduler.js');
const { signToken } = await import('../middleware/auth.js');
const { default: mongoose } = await import('mongoose');

let server, base, admin, ravi, priya, lead;
const tokens = {};

async function call(who, method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokens[who]}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

const soon = (min = 60) => new Date(Date.now() + min * 60_000).toISOString();
const later = () => new Date(Date.now() + 2 * 60 * 60_000); // "now" for the sender, after soon()
const sub = (n) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${n}`, keys: { p256dh: 'p', auth: 'a' } });
const create = (who, o = {}) => call(who, 'POST', '/reminders', { note: 'Call back', dueAt: soon(), ...o });

// A sender that records what it was asked to send.
function recorder(fail) {
  const sent = [];
  const send = async (subscription, payload) => {
    if (fail) throw Object.assign(new Error('push failed'), { statusCode: fail });
    sent.push({ endpoint: subscription.endpoint, payload });
  };
  return { sent, send };
}

before(async () => {
  await connectDB();
  [admin, ravi, priya] = await User.create([
    { name: 'Boss', email: 'boss@t.local', passwordHash: 'x', role: 'admin' },
    { name: 'Ravi', email: 'ravi@t.local', passwordHash: 'x', role: 'staff', canViewAll: true },
    { name: 'Priya', email: 'priya@t.local', passwordHash: 'x', role: 'staff' },
  ]);
  for (const [k, u] of Object.entries({ admin, ravi, priya })) tokens[k] = signToken(u);
  lead = await Lead.create({ ownerName: 'Suresh', phone: '9000000001', address: 'x', area: 'Udupi', status: 'Interested', createdBy: priya._id });
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});

beforeEach(async () => {
  await Reminder.deleteMany({});
  await PushSubscription.deleteMany({});
});

after(async () => {
  server?.close();
  await mongoose.disconnect();
  process.exit(0);
});

test('a reminder needs a note and a future time', async () => {
  assert.equal((await create('ravi', { note: '  ' })).body.message, 'Write what to remind you about');
  assert.equal((await create('ravi', { note: 'x'.repeat(501) })).body.message, 'The note can be at most 500 characters');
  assert.equal((await create('ravi', { dueAt: soon(-5) })).body.message, 'Choose a time that is still ahead');
  assert.equal((await create('ravi', { dueAt: 'nonsense' })).status, 400);
  assert.equal((await create('ravi', { dueAt: soon(400 * 24 * 60) })).status, 400);
  assert.equal((await create('ravi', { leadId: 'abc' })).status, 404);
  assert.equal((await create('ravi')).status, 201);
});

test('each person sees and changes only their own reminders, the admin too', async () => {
  const id = (await create('ravi', { leadId: String(lead._id) })).body.reminder._id;
  const mine = (await call('ravi', 'GET', '/reminders')).body;
  assert.equal(mine.upcoming.length, 1);
  assert.equal(mine.upcoming[0].lead.ownerName, 'Suresh');
  for (const who of ['priya', 'admin']) {
    assert.equal((await call(who, 'GET', '/reminders')).body.upcoming.length, 0);
    assert.equal((await call(who, 'PATCH', `/reminders/${id}`, { done: true })).status, 404);
    assert.equal((await call(who, 'DELETE', `/reminders/${id}`)).status, 404);
  }
  assert.equal((await call('ravi', 'DELETE', `/reminders/${id}`)).status, 200);
  assert.equal(await Reminder.countDocuments(), 0);
});

test('a person can have at most 100 waiting reminders', async () => {
  await Reminder.insertMany(Array.from({ length: 100 }, () => ({ user: ravi._id, note: 'n', dueAt: soon() })));
  assert.equal((await create('ravi')).status, 400);
  assert.equal((await create('priya')).status, 201);
});

test('a due reminder is sent once to each of the phones, even with two senders running', async () => {
  await call('ravi', 'POST', '/push/subscribe', sub('a'));
  await call('ravi', 'POST', '/push/subscribe', sub('b'));
  await create('ravi', { leadId: String(lead._id) });
  const r = recorder();
  await Promise.all([sendDueReminders(r.send, later()), sendDueReminders(r.send, later())]);
  assert.equal(r.sent.length, 2);
  assert.equal(r.sent[0].payload.title, 'Isha · Reminder');
  assert.equal(r.sent[0].payload.body, 'Suresh: Call back');
  assert.equal(r.sent[0].payload.url, `/lead/?id=${lead._id}`);
  const mine = (await call('ravi', 'GET', '/reminders')).body;
  assert.equal(mine.past.length, 1);
  assert.equal(mine.upcoming.length, 0);
});

test('a reminder that is not due yet is left alone', async () => {
  await call('ravi', 'POST', '/push/subscribe', sub('a'));
  await create('ravi');
  const r = recorder();
  await sendDueReminders(r.send);
  assert.equal(r.sent.length, 0);
});

test('a failed send is retried, and given up after a few tries', async () => {
  await call('ravi', 'POST', '/push/subscribe', sub('a'));
  await create('ravi');
  const bad = recorder(500);
  let now = later();
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    await sendDueReminders(bad.send, now);
    now = new Date(now.getTime() + 5 * 60_000);
  }
  const saved = await Reminder.findOne();
  assert.equal(saved.attempts, MAX_ATTEMPTS);
  assert.ok(saved.sentAt, 'moves to Past instead of waiting forever');
});

test('a phone the push service no longer knows is forgotten', async () => {
  await call('ravi', 'POST', '/push/subscribe', sub('a'));
  await create('ravi');
  await sendDueReminders(recorder(410).send, later());
  assert.equal(await PushSubscription.countDocuments(), 0);
});

test('nothing is sent to a switched-off account or about a lead in the Bin', async () => {
  await call('ravi', 'POST', '/push/subscribe', sub('a'));
  const gone = await Lead.create({ ownerName: 'Gone', phone: '9000000002', address: 'x', area: 'Udupi', status: 'Interested', createdBy: ravi._id });
  await create('ravi', { leadId: String(gone._id) });
  await Lead.updateOne({ _id: gone._id }, { deletedAt: new Date() });
  const r = recorder();
  await sendDueReminders(r.send, later());
  await Reminder.create({ user: ravi._id, note: 'n', dueAt: soon() });
  await User.updateOne({ _id: ravi._id }, { isActive: false });
  await sendDueReminders(r.send, later());
  await User.updateOne({ _id: ravi._id }, { isActive: true });
  assert.equal(r.sent.length, 0);
});

test('snoozing makes a sent reminder wait again; done takes it off the list', async () => {
  await call('ravi', 'POST', '/push/subscribe', sub('a'));
  const id = (await create('ravi')).body.reminder._id;
  await sendDueReminders(recorder().send, later());
  assert.equal((await call('ravi', 'PATCH', `/reminders/${id}`, { dueAt: soon() })).status, 200);
  assert.equal((await call('ravi', 'GET', '/reminders')).body.upcoming.length, 1);
  await call('ravi', 'PATCH', `/reminders/${id}`, { done: true });
  const mine = (await call('ravi', 'GET', '/reminders')).body;
  assert.equal(mine.upcoming.length, 0);
  assert.equal(mine.past[0].done, true);
});

test('only real push services are accepted as phone addresses', async () => {
  for (const endpoint of ['http://fcm.googleapis.com/x', 'https://evil.example/x', 'https://fcm.googleapis.com.evil.example/x',
    'https://169.254.169.254/x', 'https://fcm.googleapis.com:8443/x', 'nonsense']) {
    assert.equal((await call('ravi', 'POST', '/push/subscribe', { ...sub('a'), endpoint })).status, 400, endpoint);
  }
  for (const endpoint of ['https://web.push.apple.com/x', 'https://updates.push.services.mozilla.com/x', 'https://x.notify.windows.com/w/?token=1']) {
    assert.equal((await call('ravi', 'POST', '/push/subscribe', { ...sub('a'), endpoint })).status, 200, endpoint);
  }
  assert.equal((await call('ravi', 'GET', '/push/key')).body.key, 'test-public-key');
});

test('a shared phone belongs to whoever subscribed last, and only they can remove it', async () => {
  await call('ravi', 'POST', '/push/subscribe', sub('a'));
  await call('priya', 'POST', '/push/subscribe', sub('a'));
  assert.equal(await PushSubscription.countDocuments(), 1);
  await call('ravi', 'POST', '/push/unsubscribe', { endpoint: sub('a').endpoint });
  assert.equal(await PushSubscription.countDocuments(), 1);
  await call('priya', 'POST', '/push/unsubscribe', { endpoint: sub('a').endpoint });
  assert.equal(await PushSubscription.countDocuments(), 0);
});

test('a password reset or switching an account off removes its phones', async () => {
  await call('ravi', 'POST', '/push/subscribe', sub('a'));
  await call('admin', 'PATCH', `/users/${ravi._id}`, { isActive: false });
  assert.equal(await PushSubscription.countDocuments(), 0);
  await User.updateOne({ _id: ravi._id }, { isActive: true });
});

test('the sender checks every 5 seconds, so a due reminder goes out within seconds', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  let checks = 0;
  const stop = startReminderScheduler(recorder().send, async () => { checks++; });
  await new Promise((r) => setTimeout(r, 200)); // the first check, made right away
  assert.equal(checks, 1);
  t.mock.timers.tick(4999);
  assert.equal(checks, 1);
  t.mock.timers.tick(1);
  assert.equal(checks, 2);
  stop();
});
