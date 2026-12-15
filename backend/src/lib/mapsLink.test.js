import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pointFromMapsUrl, resolveMapsLink, MapsLinkError } from './mapsLink.js';

const near = (p, lat, lng, by = 0.00001) => assert.ok(Math.abs(p.lat - lat) < by && Math.abs(p.lng - lng) < by, JSON.stringify(p));

// Real addresses that Google's share links lead to.
const PLACE = "https://www.google.com/maps/place/ITI+Layout+Bus+Stop/@12.9663203,77.501082,19.56z/data=!4m6!3m5!1s0x3bae3d1172bf432d:0xb5e47da72a57aa1b!8m2!3d12.9660185!4d77.5007337!16s%2Fg%2F11pzs5zwp_?entry=tts";
const PLUS = "https://www.google.com/maps?q=XHPR+4MV+Indiragandhi+Musical+Fountain+Park,+Raj+Bhavan+Rd,+Opposite+to+Jawahar+Lal+Nehru+Planetarium,+Vasanth+Nagar,+Bengaluru,+Karnataka+560051&ftid=0x3bae16695d0f2cef:0x1866df76cc9a9138&hl=en-IN&gl=in&entry=gps";

test('a named place gives its own spot, marked as a place', () => {
  const p = pointFromMapsUrl(PLACE);
  near(p, 12.966019, 77.500734);
  assert.deepEqual([p.kind, p.name], ['place', 'ITI Layout Bus Stop']);
});

test('a link with only a Plus Code and an address gives the code and the town', () => {
  assert.deepEqual(pointFromMapsUrl(PLUS), {
    kind: 'place', plusCode: 'XHPR+4MV', near: 'Bengaluru, Karnataka 560051', name: 'Indiragandhi Musical Fountain Park',
  });
});

test('a dropped pin is marked as a pin, however Google writes it', () => {
  for (const href of [
    'https://www.google.com/maps/place/13.3317,74.7392/@13.3317,74.7392,17z',
    'https://www.google.com/maps/place/13.3317+74.7392/@13.3317,74.7392,17z',
    'https://www.google.com/maps/place/13%C2%B019\'54.0%22N+74%C2%B044\'21.3%22E/@13.3317,74.7392,17z/data=!3m1!4b1!4m4!3m3!8m2!3d13.3317!4d74.7392',
    'https://www.google.com/maps?q=13.3317,74.7392',
    'https://www.google.com/maps?q=13.3317%2C74.7392&entry=x',
    'https://www.google.com/maps/search/?api=1&query=13.3317,74.7392',
    'https://maps.google.com/?ll=13.3317,74.7392&z=17',
  ]) {
    const p = pointFromMapsUrl(href);
    assert.equal(p?.kind, 'pin', href);
    near(p, 13.3317, 74.7392);
  }
});

test('a map view with no place is a place without a name', () => {
  const p = pointFromMapsUrl('https://www.google.com/maps/@13.3317,74.7392,15z');
  assert.deepEqual([p.kind, p.name], ['place', '']);
});

test('addresses with no spot in them, and impossible spots, give nothing', () => {
  for (const href of ['https://www.google.com/maps/place/Some+Place', 'https://www.google.com/maps?q=Udupi+Karnataka',
    'https://www.google.com/maps/@0,0,3z', 'https://www.google.com/maps/@95.5,74.7,15z', 'not a link']) {
    assert.equal(pointFromMapsUrl(href), null, href);
  }
});

// A fake Google: each address maps to what it answers.
function google(table) {
  const asked = [];
  const fetchFn = async (url, opts) => {
    asked.push(String(url));
    assert.equal(opts.redirect, 'manual', 'redirects must be followed by us, one at a time');
    const hop = table[String(url)];
    if (!hop) throw new Error('unexpected address ' + url);
    if (hop instanceof Error) throw hop;
    return new Response(null, { status: hop.status ?? 200, headers: hop.location ? { location: hop.location } : {} });
  };
  return { fetchFn, asked };
}

test('a short share link is followed until the spot shows up, and no further', async () => {
  const { fetchFn, asked } = google({
    'https://maps.app.goo.gl/abc': { status: 302, location: 'https://www.google.com/url?x=1' }, // not a maps page: refused below
  });
  await assert.rejects(resolveMapsLink('https://maps.app.goo.gl/abc', { fetchFn }), MapsLinkError);
  assert.equal(asked.length, 1);

  const ok = google({
    'https://maps.app.goo.gl/abc': { status: 302, location: 'https://www.google.com/maps?g_st=ic' },
    'https://www.google.com/maps?g_st=ic': { status: 302, location: PLACE },
    [PLACE]: { status: 200 },
  });
  const p = await resolveMapsLink('https://maps.app.goo.gl/abc', { fetchFn: ok.fetchFn });
  near(p, 12.966019, 77.500734);
  assert.equal(ok.asked.length, 2, 'stops as soon as the spot is in the address');
});

test('a full Google Maps address needs no network at all', async () => {
  const { fetchFn, asked } = google({});
  near(await resolveMapsLink(PLACE, { fetchFn }), 12.966019, 77.500734);
  assert.equal(asked.length, 0);
});

test('only Google Maps links are opened, and only over plain https', async () => {
  const { fetchFn, asked } = google({});
  for (const bad of [
    'http://maps.app.goo.gl/abc', 'https://maps.app.goo.gl.evil.com/abc', 'https://evil.com/maps/place/x',
    'https://user:pw@maps.app.goo.gl/abc', 'https://maps.app.goo.gl@evil.com/abc', 'https://maps.app.goo.gl:8443/abc',
    'https://www.google.com/search?q=x', 'https://169.254.169.254/latest/meta-data', 'http://localhost:5000/api/health',
    'file:///etc/passwd', 'javascript:alert(1)', '',
  ]) {
    await assert.rejects(resolveMapsLink(bad, { fetchFn }), (e) => e instanceof MapsLinkError && e.status === 400, bad);
  }
  assert.equal(asked.length, 0, 'nothing outside Google was ever contacted');
});

test('a redirect to anywhere else is refused before it is followed', async () => {
  for (const target of ['https://evil.com/x', 'http://www.google.com/maps?x=1', 'https://169.254.169.254/', '//evil.com/x']) {
    const { fetchFn, asked } = google({ 'https://maps.app.goo.gl/abc': { status: 302, location: target } });
    await assert.rejects(resolveMapsLink('https://maps.app.goo.gl/abc', { fetchFn }), (e) => e.status === 404, target);
    assert.deepEqual(asked, ['https://maps.app.goo.gl/abc']);
  }
});

test('endless redirects, silence and failures end with a plain error', async () => {
  const loop = google({ 'https://maps.app.goo.gl/abc': { status: 302, location: 'https://maps.app.goo.gl/abc' } });
  await assert.rejects(resolveMapsLink('https://maps.app.goo.gl/abc', { fetchFn: loop.fetchFn, maxHops: 4 }), (e) => e.status === 404);
  assert.equal(loop.asked.length, 4);

  const none = google({ 'https://maps.app.goo.gl/abc': { status: 200 } });
  await assert.rejects(resolveMapsLink('https://maps.app.goo.gl/abc', { fetchFn: none.fetchFn }), (e) => e.status === 404);

  const down = google({ 'https://maps.app.goo.gl/abc': new Error('socket hang up') });
  await assert.rejects(resolveMapsLink('https://maps.app.goo.gl/abc', { fetchFn: down.fetchFn }), (e) => e.status === 502);
});
