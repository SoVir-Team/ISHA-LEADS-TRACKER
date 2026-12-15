import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PAGE, layoutPages, wrap } from './pdfFile.js'

const measure = (text) => [...text].length * 12
const row = (sno, o = {}) => ({ sno, owner: `Owner ${sno}`, phone: '9876543210', status: 'Interested', address: '1, MG Road, Udupi', remarks: '', map: 'https://m.test', ...o })
const leads = (pages) => pages.flatMap((p) => p.items.filter((i) => i.kind === 'lead'))

test('text wraps to the width, and a word longer than a line is broken', () => {
  assert.deepEqual(wrap('aaa bbb ccc', 96, measure, 'f'), ['aaa bbb', 'ccc'])
  assert.deepEqual(wrap('abcdefghij', 48, measure, 'f'), ['abcd', 'efgh', 'ij'])
  assert.deepEqual(wrap('  spaced\n\n out  ', 999, measure, 'f'), ['spaced out'])
  assert.deepEqual(wrap('', 99, measure, 'f'), [])
})

test('no leads means no pages, one lead means one page', () => {
  assert.equal(layoutPages([], measure).length, 0)
  assert.equal(layoutPages([{ area: 'Udupi', rows: [row(1)] }], measure).length, 1)
})

test('every lead appears once, fits inside its page, and long lists run to more pages', () => {
  const rows = Array.from({ length: 1000 }, (_, i) => row(i + 1, i % 7 ? {} : { remarks: 'word '.repeat(400), address: 'street '.repeat(70) }))
  const pages = layoutPages([{ area: 'Udupi', rows }], measure)
  assert.ok(pages.length > 50)
  assert.deepEqual(leads(pages).map((l) => l.row.sno), rows.map((r) => r.sno))
  for (const page of pages) {
    for (const item of page.items) assert.ok(item.y >= PAGE.top && item.y + item.height <= PAGE.bottom, `${item.kind} at ${item.y}+${item.height}`)
  }
})

test('an area heading is never left alone at the foot of a page, and is repeated when it carries on', () => {
  const groups = ['A', 'B', 'C', 'D'].map((area) => ({ area, rows: Array.from({ length: 9 }, (_, i) => row(i + 1)) }))
  for (const page of layoutPages(groups, measure)) {
    assert.equal(page.items[0].kind, 'area')
    assert.equal(page.items.at(-1).kind, 'lead')
  }
  const texts = layoutPages([{ area: 'Udupi', rows: Array.from({ length: 30 }, (_, i) => row(i + 1)) }], measure).map((p) => p.items[0].text)
  assert.equal(texts[0], 'Udupi (30)')
  assert.equal(texts[1], 'Udupi (continued)')
})

test('even the longest possible lead stays on its page, and says there is more', () => {
  const wide = (text) => [...text].length * 24 // wide letters: about half as many to a line
  const long = row(1, { owner: 'n'.repeat(100), address: 'street '.repeat(71), remarks: 'word '.repeat(400) })
  const [lead] = leads(layoutPages([{ area: 'Udupi', rows: [long] }], wide))
  assert.ok(lead.y + lead.height <= PAGE.bottom, `ends at ${lead.y + lead.height}`)
  assert.match(lead.remarks.at(-1), /more in the app/)
})

test('the table columns fill the page width exactly, and long cells wrap inside their column', async () => {
  const { COLUMNS } = await import('./pdfFile.js')
  assert.equal(COLUMNS.reduce((sum, c) => sum + c.width, 0), PAGE.right - PAGE.left)
  const [lead] = leads(layoutPages([{ area: 'Udupi', rows: [row(1, { address: 'x'.repeat(200), remarks: 'note' })] }], measure))
  const addressWidth = COLUMNS.find((c) => c.key === 'address').width - 16
  for (const line of lead.address) assert.ok(measure(line) <= addressWidth, line.length)
  assert.deepEqual(lead.remarks.length, 1)
})
