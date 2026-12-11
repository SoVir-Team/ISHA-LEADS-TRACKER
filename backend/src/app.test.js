import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import app from './app.js';

let server;
let base;
before(async () => {
  process.env.NETLIFY_SIGNATURE_SECRET = 'app-test-secret';
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => {
  delete process.env.NETLIFY_SIGNATURE_SECRET;
  server.close();
});

test('the API refuses unsigned requests before doing any work', async () => {
  const res = await fetch(`${base}/api/auth/me`);
  assert.equal(res.status, 401);
  assert.equal((await res.json()).message, 'Not allowed');
});

test('signed requests reach the routes', async () => {
  const sig = jwt.sign({ iss: 'netlify' }, 'app-test-secret', { algorithm: 'HS256' });
  const res = await fetch(`${base}/api/nope`, { headers: { 'x-nf-sign': sig } });
  assert.notEqual((await res.json()).message, 'Not allowed');
});

test('health check answers without a signature', async () => {
  assert.equal((await fetch(`${base}/api/health`)).status, 200);
});
