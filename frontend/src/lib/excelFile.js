// The Excel file. The library is loaded only when someone exports.
// Every cell is written as a plain value (never a formula), so typed text can't run in Excel.

const COLUMNS = [
  ['S.No.', 7], ['Owner', 24], ['Phone', 14], ['Area', 16], ['Address', 46], ['Status', 16],
  ['Remarks', 40], ['Date added', 13], ['Collected by', 18], ['Map', 12], ['Open in app', 13],
]

export async function excelBlob(rows, heading) {
  // The browser bundle: the package's main entry pulls in Node-only file reading, which breaks the build.
  const module = await import('exceljs/dist/exceljs.min.js')
  const ExcelJS = module.default || module
  const book = new ExcelJS.Workbook()
  const sheet = book.addWorksheet('Leads', { views: [{ state: 'frozen', ySplit: 2 }] })
  sheet.columns = COLUMNS.map(([, width]) => ({ width }))
  sheet.addRow([heading]).font = { italic: true }
  sheet.addRow(COLUMNS.map(([title]) => title)).font = { bold: true }
  for (const r of rows) {
    const line = sheet.addRow([
      r.sno, r.owner, r.phone, r.area, r.address, r.status, r.remarks,
      // Excel has no time zones: give it the day as this phone shows it.
      new Date(Date.UTC(r.date.getFullYear(), r.date.getMonth(), r.date.getDate())),
      r.by,
      { text: 'Open map', hyperlink: r.map },
      { text: 'Open lead', hyperlink: r.link },
    ])
    line.alignment = { vertical: 'top', wrapText: true }
    line.getCell(3).numFmt = '@'
    line.getCell(8).numFmt = 'd mmm yyyy'
    for (const n of [10, 11]) line.getCell(n).font = { color: { argb: 'FF1D4ED8' }, underline: true }
  }
  const data = await book.xlsx.writeBuffer()
  return new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}
