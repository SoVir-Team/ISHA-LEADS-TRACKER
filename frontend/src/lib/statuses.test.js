import { test } from 'node:test'
import assert from 'node:assert/strict'
import { STATUSES, TONES, isPicked } from './statuses.js'

test('there are six statuses, each with its own look', () => {
  assert.deepEqual(STATUSES, ['Interested', 'Not Interested', '1st Follow-up', '2nd Follow-up', '3rd Follow-up', 'Completed'])
  for (const s of STATUSES) assert.ok(TONES[s]?.text && TONES[s].bg && TONES[s].dot, s)
})

test('"Follow-up" from Home lights up all three follow-up chips', () => {
  assert.deepEqual(STATUSES.filter((s) => isPicked('Follow-up', s)), ['1st Follow-up', '2nd Follow-up', '3rd Follow-up'])
  assert.deepEqual(STATUSES.filter((s) => isPicked('Completed', s)), ['Completed'])
  assert.deepEqual(STATUSES.filter((s) => isPicked('', s)), [])
})
