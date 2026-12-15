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

// Each lead gets its own phone number, since a number can be on only one live lead.
let nextPhone = 9000000001;
const lead = (o = {}) => ({ ownerName: 'Test Owner', phone: String(nextPhone++), address: '1, MG Road, Udupi', area: 'Udupi', status: 'Interested', ...o });

before(async () => {
  await connectDB();
  [admin, ravi, priya] = await User.create([
    { name: 'Boss', email: 'boss@t.local', passwordHash: 'x', role: 'admin' },
    { name: 'Ravi', email: 'ravi@t.local', passwordHash: 'x', role: 'staff', canViewAll: true },
    { name: 'Priya', email: 'priya@t.local', passwordHash: 'x', role: 'staff', canViewAll: true },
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

test('areas list: staff with permission see the whole team\'s counts', async () => {
  const mine = await call('ravi', 'GET', '/leads/areas');
  const all = await call('admin', 'GET', '/leads/areas');
  assert.equal(mine.status, 200);
  const mitAll = all.body.areas.find((a) => a.area === 'MIT Campus');
  const mitMine = mine.body.areas.find((a) => a.area === 'MIT Campus');
  assert.equal(mitAll.count, 2);
  assert.equal(mitMine.count, 2);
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
  assert.equal(detail.status, 200);
  assert.equal(detail.body.canDelete, false);
  assert.equal(detail.body.canEdit, false);
});

test('staff with permission see the whole team\'s list and stats', async () => {
  await call('priya', 'POST', '/leads', lead({ ownerName: 'Team Visible' }));
  const list = await call('ravi', 'GET', '/leads?search=Team Visible');
  assert.equal(list.status, 200);
  assert.equal(list.body.items.length, 1);
  assert.equal(list.body.items[0].createdBy.name, 'Priya');
  const mine = await call('ravi', 'GET', '/leads/stats');
  const all = await call('admin', 'GET', '/leads/stats');
  assert.equal(mine.status, 200);
  assert.equal(mine.body.total, all.body.total);
});

test('staff with permission can read a colleague\'s lead but not edit it', async () => {
  const l = (await call('priya', 'POST', '/leads', lead())).body.lead;
  const detail = await call('ravi', 'GET', `/leads/${l._id}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.canEdit, false);
  const put = await call('ravi', 'PUT', `/leads/${l._id}`, lead({ remarks: 'Changed by Ravi' }));
  assert.equal(put.status, 403);
  assert.equal(put.body.message, 'You can only edit your own leads');
  assert.equal((await Lead.findById(l._id)).remarks, '');
});

test('staff can edit their own lead and it records who edited it', async () => {
  const l = (await call('ravi', 'POST', '/leads', lead())).body.lead;
  assert.equal((await call('ravi', 'GET', `/leads/${l._id}`)).body.canEdit, true);
  assert.equal((await call('ravi', 'PUT', `/leads/${l._id}`, lead({ remarks: 'Mine' }))).status, 200);
  assert.equal((await call('priya', 'GET', `/leads/${l._id}`)).body.lead.updatedBy.name, 'Ravi');
});

test('admin can edit any lead', async () => {
  const l = (await call('ravi', 'POST', '/leads', lead())).body.lead;
  assert.equal((await call('admin', 'GET', `/leads/${l._id}`)).body.canEdit, true);
  assert.equal((await call('admin', 'PUT', `/leads/${l._id}`, lead({ ownerName: 'Edited By Boss' }))).status, 200);
  const saved = (await call('ravi', 'GET', `/leads/${l._id}`)).body.lead;
  assert.equal(saved.updatedBy.name, 'Boss');
  assert.equal(saved.createdBy.name, 'Ravi');
});

test('staff names list has names only', async () => {
  const r = await call('ravi', 'GET', '/leads/staff');
  assert.equal(r.status, 200);
  assert.ok(r.body.staff.some((s) => s.name === 'Priya'));
  assert.ok(r.body.staff.every((s) => !('email' in s)));
  assert.ok(r.body.staff.every((s) => typeof s.id === 'string'));
  const names = r.body.staff.map((s) => s.name);
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b)));
});

// A photo that passes isOurPhoto with whatever CLOUDINARY_CLOUD_NAME the test run has (unset here).
const photo = (id) => ({ url: `https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/isha-leads/${id}.jpg`, publicId: `isha-leads/${id}` });

test('only the creator or admin is told they can remove photos', async () => {
  const theirs = (await call('priya', 'POST', '/leads', lead())).body.lead;
  const mine = (await call('ravi', 'POST', '/leads', lead())).body.lead;
  assert.equal((await call('ravi', 'GET', `/leads/${theirs._id}`)).body.canRemovePhotos, false);
  assert.equal((await call('ravi', 'GET', `/leads/${mine._id}`)).body.canRemovePhotos, true);
  assert.equal((await call('admin', 'GET', `/leads/${theirs._id}`)).body.canRemovePhotos, true);
});

test('staff cannot add or remove photos on a colleague\'s lead', async () => {
  const l = await Lead.create({ ...lead(), photos: [photo('p1')], createdBy: priya._id });
  for (const photos of [[], [photo('p1'), photo('p4')]]) {
    assert.equal((await call('ravi', 'PUT', `/leads/${l._id}`, lead({ photos }))).status, 403);
  }
  assert.equal((await Lead.findById(l._id)).photos.length, 1);
});

test('the creator can remove their photos, and a kept photo keeps its stored url', async () => {
  const l = await Lead.create({ ...lead(), photos: [photo('p3')], createdBy: priya._id });
  const forged = { ...photo('other'), publicId: 'isha-leads/p3' };
  assert.equal((await call('priya', 'PUT', `/leads/${l._id}`, lead({ photos: [forged] }))).status, 200);
  assert.equal((await Lead.findById(l._id)).photos[0].url, photo('p3').url);
  assert.equal((await call('priya', 'PUT', `/leads/${l._id}`, lead({ photos: [] }))).status, 200);
  assert.equal((await Lead.findById(l._id)).photos.length, 0);
});

test('admin can remove photos from anyone\'s lead', async () => {
  const l = await Lead.create({ ...lead(), photos: [photo('p2')], createdBy: priya._id });
  assert.equal((await call('admin', 'PUT', `/leads/${l._id}`, lead({ photos: [] }))).status, 200);
  assert.equal((await Lead.findById(l._id)).photos.length, 0);
});

test('deleting and restoring a lead does not change its edit time', async () => {
  const l = (await call('ravi', 'POST', '/leads', lead())).body.lead;
  assert.equal((await call('ravi', 'PUT', `/leads/${l._id}`, lead({ remarks: 'Edited' }))).status, 200);
  const earlier = new Date(Date.now() - 60000);
  await Lead.updateOne({ _id: l._id }, { $set: { updatedAt: earlier } }, { timestamps: false });
  const before = (await call('ravi', 'GET', `/leads/${l._id}`)).body.lead;
  assert.equal(before.updatedAt, earlier.toISOString());
  assert.equal((await call('ravi', 'DELETE', `/leads/${l._id}`)).status, 200);
  assert.equal((await call('ravi', 'POST', `/leads/${l._id}/restore`)).status, 200);
  const after = (await call('ravi', 'GET', `/leads/${l._id}`)).body.lead;
  assert.equal(after.updatedAt, earlier.toISOString());
  assert.equal(after.updatedBy.name, 'Ravi');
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

test('a lead can carry its site pin; the detail returns it', async () => {
  const l = (await call('ravi', 'POST', '/leads', lead({ location: { lat: 13.3409, lng: 74.7421 } }))).body.lead;
  assert.deepEqual(l.location, { lat: 13.3409, lng: 74.7421 });
  assert.deepEqual((await call('priya', 'GET', `/leads/${l._id}`)).body.lead.location, { lat: 13.3409, lng: 74.7421 });
  assert.equal((await call('ravi', 'POST', '/leads', lead())).body.lead.location, null);
});

test('a bad site pin is refused', async () => {
  for (const location of [{ lat: 91, lng: 74 }, { lat: 13 }, { lat: '13', lng: '74' }, { lat: 13, lng: -181 }, 'here', [13, 74]]) {
    const r = await call('ravi', 'POST', '/leads', lead({ location }));
    assert.equal(r.status, 400, JSON.stringify(location));
    assert.equal(r.body.message, 'Invalid location');
  }
});

test('an edit without a pin keeps it; null clears it', async () => {
  const l = (await call('ravi', 'POST', '/leads', lead({ location: { lat: 13.3, lng: 74.7 } }))).body.lead;
  const kept = await call('ravi', 'PUT', `/leads/${l._id}`, lead({ remarks: 'called' }));
  assert.deepEqual(kept.body.lead.location, { lat: 13.3, lng: 74.7 });
  const cleared = await call('ravi', 'PUT', `/leads/${l._id}`, lead({ location: null }));
  assert.equal(cleared.body.lead.location, null);
});

test('a phone number already on a lead cannot be added again', async () => {
  const first = (await call('priya', 'POST', '/leads', lead({ phone: '9811111111' }))).body.lead;
  for (const phone of ['9811111111', '+91 98111 11111']) {
    const r = await call('ravi', 'POST', '/leads', lead({ phone }));
    assert.equal(r.status, 409);
    assert.equal(r.body.message, 'A lead with this phone number already exists (added by Priya)');
    assert.equal(r.body.existingId, first._id);
  }
  assert.equal(await Lead.countDocuments({ phone: '9811111111' }), 1);
});

test('an edit cannot change the number to one another lead has, but can keep its own', async () => {
  const other = (await call('priya', 'POST', '/leads', lead({ phone: '9822222222' }))).body.lead;
  const mine = (await call('ravi', 'POST', '/leads', lead({ phone: '9833333333' }))).body.lead;
  const taken = await call('ravi', 'PUT', `/leads/${mine._id}`, lead({ phone: '9822222222' }));
  assert.equal(taken.status, 409);
  assert.equal(taken.body.existingId, other._id);
  assert.equal((await call('ravi', 'PUT', `/leads/${mine._id}`, lead({ phone: '9833333333', remarks: 'Same number' }))).status, 200);
});

test('an old duplicate saved before the rule can still be edited', async () => {
  await Lead.create({ ...lead({ phone: '9844444444' }), createdBy: priya._id });
  const old = await Lead.create({ ...lead({ phone: '9844444444' }), createdBy: ravi._id });
  assert.equal((await call('ravi', 'PUT', `/leads/${old._id}`, lead({ phone: '9844444444', remarks: 'Still editable' }))).status, 200);
});

test('a lead in the Bin does not block its number, and is not restored over a newer one', async () => {
  const gone = (await call('ravi', 'POST', '/leads', lead({ phone: '9855555555' }))).body.lead;
  assert.equal((await call('ravi', 'DELETE', `/leads/${gone._id}`)).status, 200);
  assert.equal((await call('priya', 'POST', '/leads', lead({ phone: '9855555555' }))).status, 201);
  const r = await call('ravi', 'POST', `/leads/${gone._id}/restore`);
  assert.equal(r.status, 409);
  assert.equal(r.body.message, 'A lead with this phone number already exists (added by Priya)');
  assert.ok((await Lead.findById(gone._id)).deletedAt);
});

test('two saves of the same new number at the same moment: only one gets in', async () => {
  const phone = String(nextPhone++);
  const [a, b] = await Promise.all([
    call('ravi', 'POST', '/leads', lead({ phone })),
    call('priya', 'POST', '/leads', lead({ phone })),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [201, 409]);
  assert.equal(await Lead.countDocuments({ phone, deletedAt: null }), 1);
});

test('too-long text gets a plain message', async () => {
  const name = await call('ravi', 'POST', '/leads', lead({ ownerName: 'A'.repeat(101) }));
  assert.equal(name.status, 400);
  assert.equal(name.body.message, 'Owner name can be at most 100 characters');
  const address = await call('ravi', 'POST', '/leads', lead({ address: 'A'.repeat(501) }));
  assert.equal(address.body.message, 'Address can be at most 500 characters');
  const remarks = await call('ravi', 'POST', '/leads', lead({ remarks: 'A'.repeat(2001) }));
  assert.equal(remarks.body.message, 'Remarks can be at most 2000 characters');
});

test('areas?mine=1 lists only my own areas and counts', async () => {
  await call('priya', 'POST', '/leads', lead({ area: 'Only Priya Town' }));
  await call('ravi', 'POST', '/leads', lead({ area: 'Ravi Nagar' }));
  await call('ravi', 'POST', '/leads', lead({ area: 'Ravi Nagar' }));
  const mine = (await call('ravi', 'GET', '/leads/areas?mine=1')).body.areas;
  assert.ok(!mine.some((a) => a.area === 'Only Priya Town'));
  assert.equal(mine.find((a) => a.area === 'Ravi Nagar').count, 2);
  const team = (await call('ravi', 'GET', '/leads/areas')).body.areas;
  assert.ok(team.some((a) => a.area === 'Only Priya Town'));
});

// The VPS runs two API copies, so the lock has to live in the database. These act as the other copy.
test('a save waits while the other API copy is saving the same number', async () => {
  const phone = String(nextPhone++);
  await mongoose.connection.collection('phonelocks').insertOne({ _id: phone, createdAt: new Date() });
  let done = false;
  const pending = call('ravi', 'POST', '/leads', lead({ phone })).finally(() => { done = true; });
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(done, false, 'must wait for the lock');
  await Lead.create({ ...lead({ phone }), createdBy: priya._id });
  await mongoose.connection.collection('phonelocks').deleteOne({ _id: phone });
  assert.equal((await pending).status, 409);
});

test('a lock left behind by a crashed copy does not block the number', async () => {
  const phone = String(nextPhone++);
  await mongoose.connection.collection('phonelocks').insertOne({ _id: phone, createdAt: new Date(Date.now() - 60_000) });
  assert.equal((await call('ravi', 'POST', '/leads', lead({ phone }))).status, 201);
});

test('a lead can be in any of the six statuses, and counts and filters see all follow-ups together', async () => {
  const before = (await call('priya', 'GET', '/leads/mine/stats')).body.byStatus;
  const statuses = ['Interested', 'Not Interested', '1st Follow-up', '2nd Follow-up', '3rd Follow-up', 'Completed'];
  for (const status of statuses) assert.equal((await call('priya', 'POST', '/leads', lead({ status }))).status, 201, status);
  const { byStatus } = (await call('priya', 'GET', '/leads/mine/stats')).body;
  for (const status of statuses) assert.equal(byStatus[status], before[status] + 1, status);
  assert.equal(byStatus['Follow-up'], before['Follow-up'] + 3);

  const one = await call('priya', 'GET', '/leads/mine?status=2nd%20Follow-up');
  assert.equal(one.body.total, byStatus['2nd Follow-up']);
  for (const path of ['/leads/mine?status=Follow-up', `/leads?status=Follow-up&staff=${priya._id}`]) {
    const res = await call('priya', 'GET', path);
    assert.equal(res.body.total, byStatus['Follow-up'], path);
    assert.ok(res.body.items.every((l) => l.status.endsWith(' Follow-up')), path);
  }
});

test('an app that has not refreshed yet can still save "Follow-up"', async () => {
  const res = await call('ravi', 'POST', '/leads', lead({ status: 'Follow-up' }));
  assert.equal(res.status, 201);
  assert.equal(res.body.lead.status, '1st Follow-up');
});
