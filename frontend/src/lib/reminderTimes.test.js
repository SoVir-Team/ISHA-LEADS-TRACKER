import { test } from 'node:test'
import assert from 'node:assert/strict'
import { presetTime, presets, toInputValue, whenLabel } from './reminderTimes.js'

const at = (h, m = 0, day = 12) => new Date(2026, 11, day, h, m)

test('the quick choices are 10 min, 30 min, 1 hour and 2 hours', () => {
  assert.deepEqual(presets.map((p) => p.label), ['10 min', '30 min', '1 hour', '2 hours'])
})

test('quick times count from now', () => {
  const now = at(11, 20)
  assert.deepEqual(presetTime('10m', now), at(11, 30))
  assert.deepEqual(presetTime('30m', now), at(11, 50))
  assert.deepEqual(presetTime('1h', now), at(12, 20))
  assert.deepEqual(presetTime('2h', now), at(13, 20))
  assert.equal(presetTime('today4', now), null)
})

test('quick times land on the exact minute shown, not partway through it', () => {
  const tapped = new Date(2026, 11, 12, 14, 30, 45, 500)
  assert.deepEqual(presetTime('10m', tapped), at(14, 40))
  assert.deepEqual(presetTime('1h', tapped), at(15, 30))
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
