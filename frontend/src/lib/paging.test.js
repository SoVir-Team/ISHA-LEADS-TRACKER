import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PAGE_SIZE, serialStart } from './paging.js'

test('serial numbers carry on across pages, so page 2 starts after page 1', () => {
  assert.equal(PAGE_SIZE, 20)
  assert.equal(serialStart(1), 1)
  assert.equal(serialStart(2), 21)
  assert.equal(serialStart(5), 81)
})

test('a missing or broken page number starts at 1', () => {
  for (const page of [undefined, null, 0, -3, NaN, 'x']) assert.equal(serialStart(page), 1, String(page))
})
