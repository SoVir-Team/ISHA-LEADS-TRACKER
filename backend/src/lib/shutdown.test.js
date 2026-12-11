import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { gracefulStop } from './shutdown.js';

test('gracefulStop lets an in-flight request finish, then disconnects', async () => {
  let release;
  const server = http.createServer((req, res) => { release = () => res.end('done'); });
  server.listen(0);
  await new Promise((r) => server.once('listening', r));
  const pending = fetch(`http://127.0.0.1:${server.address().port}/`).then((r) => r.text());
  await new Promise((r) => setTimeout(r, 50));

  let disconnected = false;
  const stopping = gracefulStop(server, async () => { disconnected = true; }, 2000);
  assert.equal(disconnected, false);
  release();
  assert.equal(await pending, 'done');
  await stopping;
  assert.equal(disconnected, true);
  assert.equal(server.listening, false);
});

test('gracefulStop gives up waiting after the timeout', async () => {
  const server = http.createServer(() => {}); // never answers
  server.listen(0);
  await new Promise((r) => server.once('listening', r));
  fetch(`http://127.0.0.1:${server.address().port}/`).catch(() => {});
  await new Promise((r) => setTimeout(r, 50));
  const start = Date.now();
  await gracefulStop(server, async () => {}, 200);
  assert.ok(Date.now() - start < 1500);
});
