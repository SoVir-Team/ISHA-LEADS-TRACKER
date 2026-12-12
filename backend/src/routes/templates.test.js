// Saved WhatsApp messages ("templates"). Run with: npm test
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

process.env.USE_MEMORY_DB = '1';
process.env.JWT_SECRET = 'test-secret';
delete process.env.SEED_ADMIN_EMAIL;

const { default: app } = await import('../app.js');
const { connectDB } = await import('../db.js');
const { default: User } = await import('../models/User.js');
const { default: Template, MAX_TEMPLATES } = await import('../models/Template.js');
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
const create = (who, o = {}) => call(who, 'POST', '/templates', { title: 'Follow-up 1', body: 'Hello {name}', ...o });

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

beforeEach(async () => {
  await Template.deleteMany({});
});

after(async () => {
  server?.close();
  await mongoose.disconnect();
  process.exit(0);
});

test('a message is saved with its title, text and optional status, oldest first', async () => {
  const body = 'Hello {name},\n\nThanks for your time today 🙏\nRegards, Isha';
  const a = await create('ravi', { title: '  First visit  ', body, status: '1st Follow-up' });
  assert.equal(a.status, 201);
  assert.equal(a.body.template.title, 'First visit');
  assert.equal(a.body.template.body, body);
  assert.equal(a.body.template.status, '1st Follow-up');
  await create('ravi', { title: 'Thank you' });
  const list = await call('ravi', 'GET', '/templates');
  assert.deepEqual(list.body.templates.map((t) => [t.title, t.status]), [['First visit', '1st Follow-up'], ['Thank you', '']]);
});

test('title, text and status are checked', async () => {
  const bad = [
    [{ title: '' }, 'Give the message a title'],
    [{ title: 'x'.repeat(31) }, 'The title can be at most 30 characters'],
    [{ body: '   ' }, 'Write the message'],
    [{ body: 'x'.repeat(1001) }, 'The message can be at most 1000 characters'],
    [{ status: 'Maybe' }, 'Choose a status from the list'],
  ];
  for (const [o, message] of bad) {
    const res = await create('ravi', o);
    assert.equal(res.status, 400, message);
    assert.equal(res.body.message, message);
  }
  assert.equal(await Template.countDocuments(), 0);
});

test('each person sees and changes only their own, the admin included', async () => {
  const mine = (await create('ravi')).body.template;
  assert.deepEqual((await call('priya', 'GET', '/templates')).body.templates, []);
  assert.deepEqual((await call('admin', 'GET', '/templates')).body.templates, []);
  for (const who of ['priya', 'admin']) {
    assert.equal((await call(who, 'PATCH', `/templates/${mine._id}`, { title: 'Hacked' })).status, 404);
    assert.equal((await call(who, 'DELETE', `/templates/${mine._id}`)).status, 404);
  }
  assert.equal((await Template.findById(mine._id)).title, 'Follow-up 1');
  assert.equal((await call('ravi', 'PATCH', '/templates/not-an-id', { title: 'x' })).status, 404);
});

test('a message can be edited and deleted', async () => {
  const t = (await create('ravi', { status: 'Interested' })).body.template;
  const edited = await call('ravi', 'PATCH', `/templates/${t._id}`, { title: 'Second', body: 'New text', status: '' });
  assert.equal(edited.status, 200);
  assert.deepEqual([edited.body.template.title, edited.body.template.body, edited.body.template.status], ['Second', 'New text', '']);
  assert.equal((await call('ravi', 'PATCH', `/templates/${t._id}`, { body: '' })).status, 400);
  assert.equal((await call('ravi', 'DELETE', `/templates/${t._id}`)).status, 200);
  assert.equal(await Template.countDocuments(), 0);
});

test(`a person can save at most ${MAX_TEMPLATES}, even when saves arrive together`, async () => {
  assert.equal(MAX_TEMPLATES, 10);
  await Template.insertMany(Array.from({ length: 9 }, (_, i) => ({ user: ravi._id, title: `t${i}`, body: 'b' })));
  const results = await Promise.all([1, 2, 3].map(() => create('ravi')));
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 400, 400]);
  assert.equal(results.find((r) => r.status === 400).body.message, 'You can save up to 10 messages. Delete one to add another.');
  assert.equal(await Template.countDocuments({ user: ravi._id }), 10);
  assert.equal((await create('priya')).status, 201); // the limit is per person
});
