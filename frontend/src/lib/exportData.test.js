import { test } from 'node:test'
import assert from 'node:assert/strict'
import { describeFilters, exportFileName, exportRows, groupByArea } from './exportData.js'

const lead = (o = {}) => ({
  _id: 'abc123', ownerName: 'Asha', phone: '9876543210', area: 'Udupi', address: '1, MG Road, Udupi', status: 'Interested',
  remarks: 'Call after 5', createdAt: '2026-12-10T04:30:00.000Z', createdBy: { name: 'Ravi' }, ...o,
})

test('rows are numbered in list order, with the phone as text and a real date', () => {
  const [a, b] = exportRows([lead(), lead({ ownerName: 'Bhat', remarks: undefined, area: '', createdBy: null })], 'https://app.test')
  assert.deepEqual(a, {
    sno: 1, owner: 'Asha', phone: '9876543210', area: 'Udupi', address: '1, MG Road, Udupi', status: 'Interested', remarks: 'Call after 5',
    date: new Date('2026-12-10T04:30:00.000Z'), by: 'Ravi',
    map: 'https://www.google.com/maps/search/?api=1&query=1%2C%20MG%20Road%2C%20Udupi', link: 'https://app.test/lead/?id=abc123',
  })
  assert.deepEqual([b.sno, b.owner, b.area, b.remarks, b.by], [2, 'Bhat', '', '', 'Unknown'])
})

test('the map link opens the saved pin when there is one', () => {
  const [row] = exportRows([lead({ location: { lat: 13.6251, lng: 74.6903 } })], 'https://app.test')
  assert.equal(row.map, 'https://www.google.com/maps/search/?api=1&query=13.6251%2C74.6903')
})

test('filters are described in words', () => {
  assert.equal(describeFilters({}), 'All leads')
  assert.equal(describeFilters({ area: 'Kundapura', status: 'Follow-up' }), 'Kundapura, Follow-up')
  assert.equal(describeFilters({ area: '__none', staff: 'x', staffName: 'Priya', search: 'temple' }), 'No area, by Priya, search "temple"')
  assert.equal(describeFilters({ staff: 'x' }), 'one staff member')
  assert.equal(describeFilters({ from: '2026-12-01', to: '2026-12-09' }), '1 Dec 2026 to 9 Dec 2026')
  assert.equal(describeFilters({ from: '2026-12-01' }), 'from 1 Dec 2026')
  assert.equal(describeFilters({ to: '2026-12-09' }), 'up to 9 Dec 2026')
})

test('the file name says what is inside and is safe on every phone', () => {
  const day = new Date('2026-12-14T06:00:00Z')
  assert.equal(exportFileName({ area: 'Kundapura', status: 'Follow-up' }, day, 'xlsx'), 'Leads - Kundapura - Follow-up - 14 Dec 2026.xlsx')
  assert.equal(exportFileName({}, day, 'pdf'), 'Leads - All leads - 14 Dec 2026.pdf')
  const odd = exportFileName({ search: 'a/b\\c:d*e?f"g<h>i|j', area: 'x'.repeat(200) }, day, 'pdf')
  assert.ok(!/[/\\:*?"<>|]/.test(odd), odd)
  assert.ok(odd.length <= 120 && odd.endsWith('14 Dec 2026.pdf'), odd)
})

test('the call sheet groups by area, A to Z, with no area last and numbers kept', () => {
  const rows = exportRows([lead({ area: 'Udupi' }), lead({ area: '' }), lead({ area: 'Kundapura' }), lead({ area: 'udupi' })], 'x')
  assert.deepEqual(groupByArea(rows).map((g) => [g.area, g.rows.map((r) => r.sno)]), [['Kundapura', [3]], ['Udupi', [1, 4]], ['No area', [2]]])
})

test('a very long address in any script still gives a map link Excel can hold', () => {
  const [row] = exportRows([lead({ address: 'ಕುಂದಾಪುರ '.repeat(55) })], 'https://app.test')
  assert.ok(row.map.length <= 2000, String(row.map.length))
  assert.match(decodeURIComponent(row.map), /query=ಕುಂದಾಪುರ ಕುಂದಾಪುರ/)
})
