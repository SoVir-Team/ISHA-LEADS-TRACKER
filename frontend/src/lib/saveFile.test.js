import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { shareOrDownload } from './saveFile.js'

const file = { name: 'Leads.xlsx', type: 'x' }
const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
const withShare = (share) => Object.defineProperty(globalThis, 'navigator', { value: { share }, configurable: true })
afterEach(() => original ? Object.defineProperty(globalThis, 'navigator', original) : delete globalThis.navigator)

test('a share that works is just shared, nothing is downloaded', async () => {
  withShare(async () => {})
  const saved = []
  assert.equal(await shareOrDownload(file, (f) => saved.push(f)), 'shared')
  assert.equal(saved.length, 0)
})

test('closing the share sheet changes nothing', async () => {
  withShare(async () => { throw new DOMException('closed', 'AbortError') })
  const saved = []
  assert.equal(await shareOrDownload(file, (f) => saved.push(f)), 'shared')
  assert.equal(saved.length, 0)
})

test('a share the browser refuses falls back to a download, whatever the reason', async () => {
  for (const name of ['NotAllowedError', 'DataError', 'InvalidStateError', 'TypeError']) {
    withShare(async () => { throw new DOMException('no', name) })
    const saved = []
    assert.equal(await shareOrDownload(file, (f) => saved.push(f)), 'downloaded', name)
    assert.deepEqual(saved, [file], name)
  }
})
