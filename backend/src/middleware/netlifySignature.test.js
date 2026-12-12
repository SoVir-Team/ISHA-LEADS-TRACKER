import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import { requireNetlifySignature } from './netlifySignature.js';

const SECRET = 'test-signature-secret';
let server;
let base;

before(async () => {
  const app = express();
  app.use(requireNetlifySignature);
  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.get('/api/thing', (req, res) => res.json({ ok: true }));
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const sign = (secret, claims = { iss: 'netlify' }) => jwt.sign(claims, secret, { algorithm: 'HS256' });
const get = (path, headers = {}) => fetch(base + path, { headers });

test('turned off when no secret is set (local dev, Netlify Function)', async () => {
  delete process.env.NETLIFY_SIGNATURE_SECRET;
  assert.equal((await get('/api/thing')).status, 200);
});

test('rejects requests without a signature', async () => {
  process.env.NETLIFY_SIGNATURE_SECRET = SECRET;
  const res = await get('/api/thing');
  assert.equal(res.status, 401);
});

test('rejects a signature made with the wrong secret', async () => {
  process.env.NETLIFY_SIGNATURE_SECRET = SECRET;
  assert.equal((await get('/api/thing', { 'x-nf-sign': sign('wrong') })).status, 401);
});

test('rejects a token that was not issued by Netlify', async () => {
  process.env.NETLIFY_SIGNATURE_SECRET = SECRET;
  assert.equal((await get('/api/thing', { 'x-nf-sign': sign(SECRET, { iss: 'someone' }) })).status, 401);
});

test('accepts a valid Netlify signature', async () => {
  process.env.NETLIFY_SIGNATURE_SECRET = SECRET;
  assert.equal((await get('/api/thing', { 'x-nf-sign': sign(SECRET) })).status, 200);
});

test('health check stays open for Docker and Caddy', async () => {
  process.env.NETLIFY_SIGNATURE_SECRET = SECRET;
  assert.equal((await get('/api/health')).status, 200);
});

test('also accepts the Cloudflare forwarder, and Netlify keeps working', async (t) => {
  process.env.NETLIFY_SIGNATURE_SECRET = SECRET;
  process.env.CLOUDFLARE_PROXY_SECRET = 'cloudflare-test-secret';
  t.after(() => { delete process.env.CLOUDFLARE_PROXY_SECRET; });
  assert.equal((await get('/api/thing', { 'x-proxy-secret': 'cloudflare-test-secret' })).status, 200);
  assert.equal((await get('/api/thing', { 'x-nf-sign': sign(SECRET) })).status, 200);
  assert.equal((await get('/api/thing', { 'x-proxy-secret': 'wrong-test-secret!!!!!' })).status, 401);
  assert.equal((await get('/api/thing', { 'x-proxy-secret': '' })).status, 401);
  assert.equal((await get('/api/thing')).status, 401);
});

test('an empty proxy header is no way in when Cloudflare is not set up', async () => {
  process.env.NETLIFY_SIGNATURE_SECRET = SECRET;
  delete process.env.CLOUDFLARE_PROXY_SECRET;
  assert.equal((await get('/api/thing', { 'x-proxy-secret': '' })).status, 401);
});
