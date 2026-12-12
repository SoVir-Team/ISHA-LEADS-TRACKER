import { test } from 'node:test'
import assert from 'node:assert/strict'
import { presetTime, presets, toInputValue, whenLabel } from './reminderTimes.js'

const at = (h, m = 0, day = 12) => new Date(2026, 11, day, h, m)
const keys = (now) => presets(now).map((p) => p.key)

test('quick times count from now', () => {
  const now = at(11, 20)
  assert.deepEqual(presetTime('30m', now), at(11, 50))
  assert.deepEqual(presetTime('1h', now), at(12, 20))
  assert.deepEqual(presetTime('2h', now), at(13, 20))
})

test('"Today 4 PM" is offered only while 4 PM is ahead', () => {
  assert.deepEqual(keys(at(15, 59)), ['30m', '1h', '2h', 'today4', 'tomorrow10'])
  assert.deepEqual(keys(at(16, 0)), ['30m', '1h', '2h', 'tomorrow10'])
  assert.equal(presetTime('today4', at(16, 1)), null)
  assert.deepEqual(presetTime('tomorrow10', at(23, 0, 31)), new Date(2027, 0, 1, 10, 0))
})

test('the date and time box gets local time', () => {
  assert.equal(toInputValue(at(9, 5)), '2026-12-12T09:05')
})

test('times read as today, tomorrow or a date', () => {
  const now = at(11)
  assert.match(whenLabel(at(16), now), /^Today, 4:00/)
  assert.match(whenLabel(at(10, 0, 13), now), /^Tomorrow, 10:00/)
  assert.match(whenLabel(at(10, 0, 20), now), /^20 Dec, 10:00/)
})
