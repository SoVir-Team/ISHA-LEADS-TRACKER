// GET /api/address: turns the phone's GPS position into an address. Geoapify is faked here.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

process.env.USE_MEMORY_DB = '1';
process.env.JWT_SECRET = 'test-secret';
process.env.GEOAPIFY_API_KEY = 'test-geo-key';
delete process.env.SEED_ADMIN_EMAIL;
delete process.env.CLOUDINARY_CLOUD_NAME;

const { default: app } = await import('../app.js');
const { connectDB } = await import('../db.js');
const { default: User } = await import('../models/User.js');
const { default: Lead } = await import('../models/Lead.js');
const { signToken } = await import('../middleware/auth.js');
const { default: mongoose } = await import('mongoose');

let server, base, ravi;
const tokens = {};
const realFetch = globalThis.fetch;
let geo; // what the fake Geoapify does next: (url) => Response
let google; // what the fake Google Maps does next: (url) => Response
let googleUrls = [];
let geoUrls = [];

globalThis.fetch = (url, opts) => {
  if (String(url).startsWith('https://api.geoapify.com/')) {
    geoUrls.push(String(url));
    return geo(String(url), opts);
  }
  if (/^https:\/\/(maps\.app\.goo\.gl|www\.google\.com)\//.test(String(url))) {
    googleUrls.push(String(url));
    return google(String(url), opts);
  }
  return realFetch(url, opts);
};
const reply = (results, status = 200) => async () => new Response(JSON.stringify({ results }), { status });

async function lookup(who, query) {
  const res = await realFetch(`${base}/address${query}`, { headers: who ? { Authorization: `Bearer ${tokens[who]}` } : {} });
  const raw = await res.text();
  return { status: res.status, body: JSON.parse(raw || 'null'), raw };
}

before(async () => {
  await connectDB();
  const [r, p, a] = await User.create([
    { name: 'Ravi', email: 'ravi@t.local', passwordHash: 'x', role: 'staff' },
    { name: 'Priya', email: 'priya@t.local', passwordHash: 'x', role: 'staff' },
    { name: 'Anu', email: 'anu@t.local', passwordHash: 'x', role: 'staff' },
  ]);
  ravi = r;
  Object.assign(tokens, { ravi: signToken(r), priya: signToken(p), anu: signToken(a) });
  tokens.maps = signToken(await User.create({ name: 'Maps', email: 'maps@t.local', passwordHash: 'x', role: 'staff' }));
  tokens.burst = signToken(await User.create({ name: 'Burst', email: 'burst@t.local', passwordHash: 'x', role: 'staff' }));
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});

beforeEach(() => {
  geoUrls = [];
  googleUrls = [];
  google = () => assert.fail('Google was called');
  geo = reply([{ name: 'Nazir Manzil', street: 'The Icon Driveway', city: 'udupi', state: 'Karnataka', postcode: '576101' }]);
  process.env.GEOAPIFY_API_KEY = 'test-geo-key';
});

after(async () => {
  server?.close();
  await mongoose.disconnect();
  process.exit(0);
});

test('needs a login', async () => {
  assert.equal((await lookup(null, '?lat=13.34&lng=74.74')).status, 401);
});

test('rejects missing, non-numeric or out-of-range positions without calling Geoapify', async () => {
  for (const q of ['', '?lat=13.34', '?lat=abc&lng=74', '?lat=91&lng=74', '?lat=13&lng=-181', '?lat=&lng=']) {
    const r = await lookup('ravi', q);
    assert.equal(r.status, 400, q);
    assert.equal(r.body.message, 'Invalid location');
  }
  assert.equal(geoUrls.length, 0);
});

test('returns the address, with the area in the spelling the team already uses', async () => {
  await Lead.create({ ownerName: 'A', phone: '9876543210', address: 'x', area: 'Udupi', status: 'Interested', createdBy: ravi._id });
  const r = await lookup('ravi', '?lat=13.3409&lng=74.7421');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { address: 'Nazir Manzil, The Icon Driveway, udupi, Karnataka 576101', area: 'Udupi' });
  const url = new URL(geoUrls[0]);
  assert.equal(url.pathname, '/v1/geocode/reverse');
  assert.equal(url.searchParams.get('lat'), '13.3409');
  assert.equal(url.searchParams.get('lon'), '74.7421');
  assert.equal(url.searchParams.get('apiKey'), 'test-geo-key');
});

test('a new area is tidied when nobody has used it yet', async () => {
  geo = reply([{ suburb: 'kunjibettu  east', city: 'Udupi' }]);
  assert.equal((await lookup('ravi', '?lat=13.33&lng=74.75')).body.area, 'Kunjibettu East');
});

test('404 when Geoapify finds nothing there', async () => {
  geo = reply([]);
  const r = await lookup('ravi', '?lat=0&lng=0');
  assert.equal(r.status, 404);
  assert.equal(r.body.message, 'No address found for this spot. Please type it in.');
});

test('502 when Geoapify fails or times out, without leaking the key', async () => {
  for (const fail of [reply(null, 500), async () => { throw new DOMException('timed out', 'TimeoutError'); }, async () => new Response('not json')]) {
    geo = fail;
    const r = await lookup('ravi', '?lat=13.34&lng=74.74');
    assert.equal(r.status, 502);
    assert.equal(r.body.message, "Couldn't look up the address. Please type it in.");
    assert.ok(!r.raw.includes('test-geo-key'));
  }
});

test('503 when no Geoapify key is set up', async () => {
  delete process.env.GEOAPIFY_API_KEY;
  const r = await lookup('ravi', '?lat=13.34&lng=74.74');
  assert.equal(r.status, 503);
  assert.equal(r.body.message, 'Location lookup is not set up');
  assert.equal(geoUrls.length, 0);
});

test('each person gets 20 lookups per 10 minutes; others are not affected', async () => {
  for (let i = 0; i < 20; i++) assert.equal((await lookup('priya', '?lat=13.34&lng=74.74')).status, 200);
  const r = await lookup('priya', '?lat=13.34&lng=74.74');
  assert.equal(r.status, 429);
  assert.equal(r.body.message, 'Too many location lookups. Please wait a few minutes or type the address.');
  assert.equal(geoUrls.length, 20);
  assert.equal((await lookup('anu', '?lat=13.34&lng=74.74')).status, 200);
});

test('lookups sent all at once still stop at the limit', async () => {
  const results = await Promise.all(Array.from({ length: 30 }, () => lookup('burst', '?lat=13.34&lng=74.74')));
  assert.equal(results.filter((r) => r.status === 200).length, 20);
  assert.equal(results.filter((r) => r.status === 429).length, 10);
});

test('a short Plus Code is placed using the town that came with it, and only the town is sent', async () => {
  const sent = [];
  geo = (url) => { sent.push(new URL(url)); return Response.json({ results: [{ lat: 13.3409, lon: 74.7421 }] }); };
  const r = await lookup('ravi', `/plus-code?${new URLSearchParams({ code: '8PJQ+MMQ', near: 'Udupi, Karnataka' })}`);
  assert.equal(r.status, 200);
  assert.ok(Math.abs(r.body.lat - 13.3317) < 0.0001 && Math.abs(r.body.lng - 74.7392) < 0.0001, JSON.stringify(r.body));
  assert.equal(sent.length, 1);
  assert.equal(sent[0].pathname, '/v1/geocode/search');
  assert.equal(sent[0].searchParams.get('text'), 'Udupi, Karnataka');
});

test('a full Plus Code needs no town and no lookup', async () => {
  geo = () => assert.fail('Geoapify was called');
  const r = await lookup('ravi', `/plus-code?${new URLSearchParams({ code: '7J5P8PJQ+MMQ' })}`);
  assert.equal(r.status, 200);
  assert.ok(Math.abs(r.body.lat - 13.3317) < 0.0001);
});

test('a plus sign that arrives as a space is still read', async () => {
  const r = await lookup('ravi', '/plus-code?code=7J5P8PJQ+MMQ'); // an unencoded "+" means a space
  assert.equal(r.status, 200);
});

test('Plus Code mistakes get a plain message', async () => {
  geo = () => Response.json({ results: [] });
  assert.equal((await lookup('ravi', '/plus-code?code=hello')).status, 400);
  assert.equal((await lookup('ravi', `/plus-code?${new URLSearchParams({ code: '8PJQ+MMQ' })}`)).status, 400);
  assert.equal((await lookup('ravi', `/plus-code?${new URLSearchParams({ code: '8PJQ+MMQ', near: 'Nowhere at all' })}`)).status, 404);
  assert.equal((await lookup(null, '/plus-code?code=7J5P8PJQ%2BMMQ')).status, 401);
});

const PLACE = 'https://www.google.com/maps/place/ITI+Layout+Bus+Stop/@12.9663203,77.501082,19.56z/data=!4m6!3m5!1s0x3bae3d1172bf432d:0xb5e47da72a57aa1b!8m2!3d12.9660185!4d77.5007337?entry=tts';
const PLUS_ONLY = 'https://www.google.com/maps?q=XHPR+4MV+Indiragandhi+Musical+Fountain+Park,+Raj+Bhavan+Rd,+Vasanth+Nagar,+Bengaluru,+Karnataka+560051&ftid=0x1';
const link = (url) => `/maps-link?${new URLSearchParams({ url })}`;
const redirect = (to) => () => new Response(null, { status: 302, headers: { location: to } });

test('a short share link to a named place gives its spot and name', async () => {
  google = (url) => (url.startsWith('https://maps.app.goo.gl/abc') ? redirect(PLACE)() : new Response(null, { status: 200 }));
  const r = await lookup('maps', link('https://maps.app.goo.gl/abc?g_st=ic'));
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.kind, r.body.name], ['place', 'ITI Layout Bus Stop']);
  assert.ok(Math.abs(r.body.lat - 12.966019) < 0.00001 && Math.abs(r.body.lng - 77.500734) < 0.00001, JSON.stringify(r.body));
  assert.deepEqual(googleUrls, ['https://maps.app.goo.gl/abc?g_st=ic']);
  assert.equal(geoUrls.length, 0);
});

test('a full link to a dropped pin is read without any network call', async () => {
  const r = await lookup('maps', link('https://www.google.com/maps/place/13.3317,74.7392/@13.3317,74.7392,17z'));
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { lat: 13.3317, lng: 74.7392, kind: 'pin', name: '' });
  assert.equal(googleUrls.length + geoUrls.length, 0);
});

test('a link with only a Plus Code and an address is placed using the town in it', async () => {
  geo = (url) => { geoUrls.push(url); return Response.json({ results: [{ lat: 12.9716, lon: 77.5946 }] }); };
  const r = await lookup('maps', link(PLUS_ONLY));
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.kind, r.body.name], ['place', 'Indiragandhi Musical Fountain Park']);
  assert.ok(Math.abs(r.body.lat - 12.97) < 0.1 && Math.abs(r.body.lng - 77.59) < 0.1, JSON.stringify(r.body));
  assert.equal(new URL(geoUrls[0]).searchParams.get('text'), 'Bengaluru, Karnataka 560051');
  assert.ok(!geoUrls[0].includes('Indiragandhi'), 'only the town is sent to Geoapify');
});

test('links that are not Google Maps, or lead nowhere, get a plain message', async () => {
  for (const bad of ['', 'hello', 'http://maps.app.goo.gl/abc', 'https://evil.com/maps/place/x', 'https://maps.app.goo.gl@evil.com/x']) {
    assert.equal((await lookup('maps', link(bad))).status, 400, bad);
  }
  google = redirect('https://evil.com/x');
  const away = await lookup('maps', link('https://maps.app.goo.gl/abc'));
  assert.equal(away.status, 404);
  assert.match(away.body.message, /Press and hold the exact spot/);
  assert.deepEqual(googleUrls, ['https://maps.app.goo.gl/abc']);

  google = () => { throw new Error('offline'); };
  assert.equal((await lookup('maps', link('https://maps.app.goo.gl/def'))).status, 502);
  assert.equal((await lookup(null, link(PLACE))).status, 401);
});

test('opening links counts toward the same limit as address lookups', async () => {
  const sent = [];
  for (let i = 0; i < 40 && !sent.includes(429); i++) sent.push((await lookup('maps', link(PLACE))).status);
  assert.equal(sent.at(-1), 429);
  assert.ok(sent.length <= 21, sent.length);
});
