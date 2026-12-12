import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { onRequest } from '../functions/api/[[path]].js'

// A stand-in for the API that reports what reached it.
let server
let env
before(async () => {
  server = createServer(async (req, res) => {
    let body = ''
    for await (const chunk of req) body += chunk
    res.writeHead(req.url.startsWith('/api/missing') ? 404 : 200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ method: req.method, url: req.url, headers: req.headers, body }))
  })
  await new Promise((r) => server.listen(0, r))
  env = { API_ORIGIN: `http://127.0.0.1:${server.address().port}`, PROXY_SECRET: 'forwarder-test-secret' }
})
after(() => server.close())

const call = (path, init) => onRequest({ request: new Request(`https://leads.example.test${path}`, init), env })

test('passes the method, path, query, body and login on to the API', async () => {
  const res = await call('/api/leads?status=Interested&page=2', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer abc' },
    body: '{"ownerName":"ಸುರೇಶ್"}',
  })
  const got = await res.json()
  assert.equal(res.status, 200)
  assert.equal(got.method, 'POST')
  assert.equal(got.url, '/api/leads?status=Interested&page=2')
  assert.equal(got.body, '{"ownerName":"ಸುರೇಶ್"}')
  assert.equal(got.headers.authorization, 'Bearer abc')
})

test('adds the secret and the real visitor IP, and a visitor cannot fake either', async () => {
  const res = await call('/api/auth/me', {
    headers: {
      'cf-connecting-ip': '203.0.113.7',
      'x-proxy-secret': 'made-up',
      'x-nf-client-connection-ip': '10.0.0.1',
      'x-nf-sign': 'made-up',
    },
  })
  const { headers } = await res.json()
  assert.equal(headers['x-proxy-secret'], 'forwarder-test-secret')
  assert.equal(headers['x-nf-client-connection-ip'], '203.0.113.7')
  assert.equal(headers['x-nf-sign'], undefined)
})

test('returns the API status unchanged', async () => {
  assert.equal((await call('/api/missing')).status, 404)
})
