import { test } from 'node:test'
import assert from 'node:assert/strict'
import { keyBytes } from './pushKey.js'

test("the server's push key is turned into bytes", () => {
  assert.deepEqual([...keyBytes('AQID-_8')], [1, 2, 3, 251, 255])
})
