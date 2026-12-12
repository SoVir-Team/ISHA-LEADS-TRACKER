import { test } from 'node:test'
import assert from 'node:assert/strict'
import { onRequest } from '../functions/leads/[[path]].js'

const open = (path) => onRequest({ request: new Request(`https://leads.example.test${path}`), next: () => new Response('page') })

test('old lead links move to the lead with its real id', async () => {
  for (const [from, to] of [
    ['/leads/66f1a2b3c4d5e6f7a8b9c0d1', '/lead/?id=66f1a2b3c4d5e6f7a8b9c0d1'],
    ['/leads/abc123/', '/lead/?id=abc123'],
    ['/leads/abc123/edit', '/lead/edit/?id=abc123'],
  ]) {
    const res = await open(from)
    assert.equal(res.status, 301, from)
    assert.equal(res.headers.get('location'), `https://leads.example.test${to}`, from)
  }
})

test('the real pages under /leads are served as they are', async () => {
  for (const path of ['/leads/new', '/leads/new/', '/leads/mine/?status=Interested', '/leads/all/', '/leads/new/index.html', '/leads/']) {
    assert.equal(await (await open(path)).text(), 'page', path)
  }
})
