import { test } from 'node:test'
import assert from 'node:assert/strict'
import ExcelJS from 'exceljs'
import { excelBlob } from './excelFile.js'

const row = (o = {}) => ({
  sno: 1, owner: '=HYPERLINK("http://bad.test")', phone: '9876543210', area: 'Udupi', address: 'ಕುಂದಾಪುರ, Karnataka', status: 'Interested', remarks: '',
  date: new Date(2026, 11, 10, 0, 30), by: 'Ravi', map: 'https://www.google.com/maps/search/?api=1&query=13.6%2C74.6', link: 'https://app.test/lead/?id=1', ...o,
})

async function read(blob) {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(await blob.arrayBuffer())
  return wb.worksheets[0]
}

test('the file has the confidential line and headers frozen at the top', async () => {
  const ws = await read(await excelBlob([row()], 'ISHA confidential - exported by Ravi'))
  assert.equal(ws.getCell('A1').value, 'ISHA confidential - exported by Ravi')
  assert.deepEqual(ws.getRow(2).values.slice(1), ['S.No.', 'Owner', 'Phone', 'Area', 'Address', 'Status', 'Remarks', 'Date added', 'Collected by', 'Map', 'Open in app'])
  assert.equal(ws.views[0].state, 'frozen')
  assert.equal(ws.views[0].ySplit, 2)
})

test('phone stays text, the date is a date on the right day, and typed text is never a formula', async () => {
  const ws = await read(await excelBlob([row()], 'h'))
  assert.equal(ws.getCell('C3').value, '9876543210')
  assert.equal(ws.getCell('B3').value, '=HYPERLINK("http://bad.test")')
  assert.equal(ws.getCell('B3').formula, undefined)
  assert.equal(ws.getCell('E3').value, 'ಕುಂದಾಪುರ, Karnataka')
  const date = ws.getCell('H3').value
  assert.ok(date instanceof Date)
  assert.equal(date.toISOString().slice(0, 10), '2026-12-10')
})

test('map and app cells are clickable links', async () => {
  const ws = await read(await excelBlob([row(), row({ sno: 2 })], 'h'))
  assert.deepEqual(ws.getCell('J3').value, { text: 'Open map', hyperlink: row().map })
  assert.deepEqual(ws.getCell('K4').value, { text: 'Open lead', hyperlink: row().link })
})
