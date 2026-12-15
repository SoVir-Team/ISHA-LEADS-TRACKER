import { test } from 'node:test'
import assert from 'node:assert/strict'
import { activePreset, dateLabel, exportRangeProblem, isoDay, presetRange, rangeDays, resolveExportRange, shiftDay, STAFF_EXPORT_DAYS } from './dateRange.js'

const noon = (s) => new Date(`${s}T12:00:00`)

test('a day is written the way the server reads it, from the phone\'s own calendar', () => {
  assert.equal(isoDay(new Date(2026, 11, 5, 23, 59)), '2026-12-05')
  assert.equal(isoDay(new Date(2026, 0, 1, 0, 0)), '2026-01-01')
})

test('quick ranges always end today, and each is at most 31 days', () => {
  const today = noon('2026-12-15')
  assert.deepEqual(presetRange('today', today), { from: '2026-12-15', to: '2026-12-15' })
  assert.deepEqual(presetRange('7d', today), { from: '2026-12-09', to: '2026-12-15' })
  assert.deepEqual(presetRange('30d', today), { from: '2026-11-16', to: '2026-12-15' })
  assert.deepEqual(presetRange('month', today), { from: '2026-12-01', to: '2026-12-15' })
  assert.deepEqual(presetRange('month', noon('2026-12-31')), { from: '2026-12-01', to: '2026-12-31' })
  assert.deepEqual(presetRange('30d', noon('2026-03-01')), { from: '2026-01-31', to: '2026-03-01' })
  assert.deepEqual(presetRange('any', today), { from: '', to: '' })
  for (const key of ['today', '7d', '30d', 'month']) {
    const { from, to } = presetRange(key, noon('2026-12-31'))
    assert.ok(rangeDays(from, to) <= STAFF_EXPORT_DAYS, key)
  }
})

test('the chip that is lit is the one whose dates match; anything else is custom', () => {
  const today = noon('2026-12-15')
  assert.equal(activePreset('', '', today), 'any')
  assert.equal(activePreset('2026-12-09', '2026-12-15', today), '7d')
  assert.equal(activePreset('2026-12-01', '2026-12-15', today), 'month')
  assert.equal(activePreset('2026-12-02', '2026-12-04', today), 'custom')
  assert.equal(activePreset('2026-12-02', '', today), 'custom')
})

test('days in a range count both end days, across months and leap years', () => {
  assert.equal(rangeDays('2026-12-01', '2026-12-01'), 1)
  assert.equal(rangeDays('2026-12-01', '2026-12-31'), 31)
  assert.equal(rangeDays('2026-12-01', '2027-01-01'), 32)
  assert.equal(rangeDays('2028-02-01', '2028-03-02'), 31)
  assert.equal(rangeDays('2027-02-01', '2027-03-04'), 32)
})

test('staff must pick both days, at most 31 apart; admin may export any range', () => {
  assert.match(exportRangeProblem('staff', '', ''), /choose/i)
  assert.match(exportRangeProblem('staff', '2026-12-01', ''), /choose/i)
  assert.match(exportRangeProblem('staff', '', '2026-12-31'), /choose/i)
  assert.match(exportRangeProblem('staff', '2026-12-01', '2027-01-01'), /31 days/)
  assert.match(exportRangeProblem('staff', '2026-12-10', '2026-12-01'), /before/i)
  assert.equal(exportRangeProblem('staff', '2026-12-01', '2026-12-31'), '')
  assert.equal(exportRangeProblem('admin', '', ''), '')
  assert.equal(exportRangeProblem('admin', '2025-01-01', '2026-12-31'), '')
  assert.match(exportRangeProblem('admin', '2026-12-10', '2026-12-01'), /before/i)
})

test('a day can be moved forward or back, across months and years', () => {
  assert.equal(shiftDay('2026-12-15', -30), '2026-11-15')
  assert.equal(shiftDay('2026-01-05', -10), '2025-12-26')
  assert.equal(shiftDay('2028-03-01', -1), '2028-02-29')
  assert.equal(shiftDay('2026-12-31', 1), '2027-01-01')
})

test('the Date button says what is chosen, in a few words', () => {
  const today = noon('2026-12-15')
  assert.equal(dateLabel('', '', today), '')
  assert.equal(dateLabel('2026-12-09', '2026-12-15', today), 'Last 7 days')
  assert.equal(dateLabel('2026-12-15', '2026-12-15', today), 'Today')
  assert.equal(dateLabel('2026-12-02', '2026-12-04', today), '2 Dec - 4 Dec')
  assert.equal(dateLabel('2026-12-02', '2026-12-02', today), '2 Dec')
  assert.equal(dateLabel('2025-12-30', '2026-01-02', today), '30 Dec 2025 - 2 Jan 2026')
  assert.equal(dateLabel('2026-12-02', '', today), 'From 2 Dec')
  assert.equal(dateLabel('', '2026-12-04', today), 'Up to 4 Dec')
})

test('staff with no dates are given the last 30 days, and the sheet says so', () => {
  const today = noon('2026-12-15')
  const none = resolveExportRange('staff', '', '', today)
  assert.deepEqual([none.from, none.to, none.source, none.problem], ['2026-11-16', '2026-12-15', 'default', ''])
  assert.equal(resolveExportRange('staff', '2026-12-01', '', today).source, 'default') // one end is not a range
  assert.equal(resolveExportRange('staff', '', '2026-12-01', today).source, 'default')
})

test('a staff range that fits is used as chosen; one that is too long offers the latest 31 days', () => {
  const today = noon('2026-12-15')
  const ok = resolveExportRange('staff', '2026-12-01', '2026-12-15', today)
  assert.deepEqual([ok.from, ok.to, ok.source, ok.problem], ['2026-12-01', '2026-12-15', 'chosen', ''])
  const long = resolveExportRange('staff', '2026-10-01', '2026-12-15', today)
  assert.equal(long.source, 'too-long')
  assert.match(long.problem, /31 days/)
  assert.deepEqual(long.suggestion, { from: '2026-11-15', to: '2026-12-15' })
  assert.equal(rangeDays(long.suggestion.from, long.suggestion.to), 31)
  assert.equal(resolveExportRange('staff', '2026-12-10', '2026-12-01', today).source, 'backwards')
})

test('admin is never given a default; no dates means all dates', () => {
  const today = noon('2026-12-15')
  const all = resolveExportRange('admin', '', '', today)
  assert.deepEqual([all.from, all.to, all.source, all.problem], ['', '', 'chosen', ''])
  assert.equal(resolveExportRange('admin', '2020-01-01', '2026-12-15', today).problem, '')
  assert.equal(resolveExportRange('admin', '2026-12-10', '2026-12-01', today).source, 'backwards')
})
