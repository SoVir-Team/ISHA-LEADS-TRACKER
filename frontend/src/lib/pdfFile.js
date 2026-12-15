// The PDF call sheet: a report page with a header, a table per area (column headings repeat on every
// page) and a footer with page numbers. Each A4 page is drawn on a canvas, so the phone's own text engine
// handles every script (Kannada included) with no font files, then the pages are put into a PDF.
// The library is loaded only when someone exports.

// A4 at 150 dpi. top/bottom are where the tables may go; the header and footer sit outside.
export const PAGE = { width: 1240, height: 1754, left: 70, right: 1170, top: 225, bottom: 1645 }

const FAMILY = 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", "Noto Sans Kannada", sans-serif'
const FONT = {
  brand: `700 20px ${FAMILY}`,
  title: `700 44px ${FAMILY}`,
  meta: `400 21px ${FAMILY}`,
  area: `700 28px ${FAMILY}`,
  th: `700 17px ${FAMILY}`,
  name: `600 21px ${FAMILY}`,
  cell: `400 21px ${FAMILY}`,
  note: `italic 400 19px ${FAMILY}`,
  foot: `400 18px ${FAMILY}`,
}
const COLOUR = { ink: '#0f172a', grey: '#4b5563', faint: '#6b7280', gold: '#8a6c37', line: '#e5e7eb', band: '#eceff3', zebra: '#f7f8fa', link: '#1d4ed8' }
const STATUS_COLOUR = { Interested: '#15803d', 'Not Interested': '#b91c1c', Completed: '#374151' }
const FOLLOW_UP_COLOUR = '#b45309'

// Table columns, left to right. Widths add up to the page width between the margins.
export const COLUMNS = [
  { key: 'sno', title: '#', width: 52 },
  { key: 'owner', title: 'OWNER', width: 180 },
  { key: 'phone', title: 'PHONE', width: 156 },
  { key: 'address', title: 'ADDRESS', width: 322 },
  { key: 'status', title: 'STATUS', width: 170 },
  { key: 'date', title: 'ADDED', width: 140 },
  { key: 'map', title: 'MAP', width: 80 },
]
const PAD = 8
const LINE = 30
const NOTE_LINE = 28
const ROW_PAD = 14
const HEADING = 54 // the area name
const TH_HEIGHT = 44 // the column headings
const AREA_HEIGHT = HEADING + TH_HEIGHT

const graphemes = (s) =>
  typeof Intl !== 'undefined' && Intl.Segmenter ? Array.from(new Intl.Segmenter().segment(s), (x) => x.segment) : Array.from(s)

// Breaks text into lines no wider than `width`. measure(text, font) gives the width of some text.
export function wrap(text, width, measure, font) {
  const lines = []
  let line = ''
  for (const word of String(text || '').split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word
    if (measure(next, font) <= width) { line = next; continue }
    if (line) lines.push(line)
    line = ''
    for (const ch of graphemes(word)) {
      if (line && measure(line + ch, font) > width) { lines.push(line); line = '' }
      line += ch
    }
  }
  if (line) lines.push(line)
  return lines
}

const dateText = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const textWidth = (key) => COLUMNS.find((c) => c.key === key).width - PAD * 2
const clip = (lines, max) => (lines.length > max ? [...lines.slice(0, max - 1), `${lines[max - 1]}…`] : lines)

function leadBlock(row, measure) {
  const wrapIn = (text, key, font) => wrap(text, textWidth(key), measure, font)
  // A lead must fit on one page, so the longest text is cut off with a note.
  const capacity = Math.floor((PAGE.bottom - PAGE.top - AREA_HEIGHT - ROW_PAD * 2) / LINE)
  const most = capacity - 3 // always leaves room for a line saying there is more
  const owner = clip(wrapIn(row.owner, 'owner', FONT.name), most)
  const address = clip(wrapIn(row.address, 'address', FONT.cell), most)
  const status = wrapIn(row.status, 'status', FONT.cell)
  const date = wrapIn(dateText(row.date), 'date', FONT.cell)
  const main = Math.max(owner.length, address.length, status.length, date.length, 1)
  const noteWidth = PAGE.right - PAGE.left - COLUMNS[0].width - PAD * 2
  let remarks = row.remarks ? wrap(`Remarks: ${row.remarks}`, noteWidth, measure, FONT.note) : []
  const room = Math.floor((capacity * LINE - main * LINE - 6) / NOTE_LINE)
  if (remarks.length > room) remarks = [...remarks.slice(0, room - 1), '… more in the app']
  const height = ROW_PAD * 2 + main * LINE + (remarks.length ? remarks.length * NOTE_LINE + 6 : 0)
  return { kind: 'lead', row, owner, address, status, date, remarks, height }
}

// Places area headings and leads on pages. A lead is never split across two pages, and every page
// starts with its area heading and column headings.
export function layoutPages(groups, measure) {
  const pages = []
  let page = null
  let y = 0
  const newPage = () => { page = { items: [] }; pages.push(page); y = PAGE.top }
  const put = (item) => { page.items.push({ ...item, y }); y += item.height }
  for (const group of groups) {
    group.rows.forEach((row, i) => {
      const block = leadBlock(row, measure)
      const needed = (i === 0 ? AREA_HEIGHT : 0) + block.height
      if (!page || y + needed > PAGE.bottom) {
        newPage()
        put({ kind: 'area', height: AREA_HEIGHT, text: i === 0 ? `${group.area} (${group.rows.length})` : `${group.area} (continued)` })
      } else if (i === 0) {
        put({ kind: 'area', height: AREA_HEIGHT, text: `${group.area} (${group.rows.length})` })
      }
      put(block)
    })
  }
  return pages
}

// Draws one page. `link(x, y, width, height, url)` records a tappable area.
function drawPage(ctx, page, { meta, number, total }, link) {
  const write = (text, x, y, font, colour = COLOUR.ink, align = 'left') => {
    ctx.font = font
    ctx.fillStyle = colour
    ctx.textAlign = align
    ctx.fillText(text, x, y)
    return ctx.measureText(text).width
  }
  const fill = (x, y, w, h, colour) => { ctx.fillStyle = colour; ctx.fillRect(x, y, w, h) }
  const width = PAGE.right - PAGE.left
  fill(0, 0, PAGE.width, PAGE.height, '#ffffff')
  ctx.textBaseline = 'top'

  // Header: who it is from, what it is, and what it covers.
  write('ISHA HOME AUTOMATION', PAGE.left, 52, FONT.brand, COLOUR.gold)
  write('Lead Call Sheet', PAGE.left, 80, FONT.title)
  write('CONFIDENTIAL', PAGE.right, 58, FONT.brand, COLOUR.faint, 'right')
  const lines = [`Exported by ${meta.by} on ${meta.on}`, `${meta.filters}  ·  ${meta.count} lead${meta.count === 1 ? '' : 's'}`]
  lines.forEach((line, i) => write(line, PAGE.left, 140 + i * 28, FONT.meta, COLOUR.grey))
  fill(PAGE.left, 205, width, 3, '#c9a96c')

  // Footer.
  fill(PAGE.left, 1672, width, 1, COLOUR.line)
  write('ISHA Home Automation · Internal use only', PAGE.left, 1688, FONT.foot, COLOUR.faint)
  write(`Page ${number} of ${total}`, PAGE.width / 2, 1688, FONT.foot, COLOUR.grey, 'center')
  write(meta.on, PAGE.right, 1688, FONT.foot, COLOUR.faint, 'right')

  const columnX = (index) => PAGE.left + COLUMNS.slice(0, index).reduce((sum, c) => sum + c.width, 0)

  for (const item of page.items) {
    let y = item.y
    if (item.kind === 'area') {
      write(item.text, PAGE.left, y + 14, FONT.area, COLOUR.gold)
      y += HEADING
      fill(PAGE.left, y, width, TH_HEIGHT, COLOUR.band)
      COLUMNS.forEach((c, i) => write(c.title, columnX(i) + PAD, y + 13, FONT.th, COLOUR.grey))
      continue
    }
    const { row } = item
    if (row.sno % 2 === 0) fill(PAGE.left, y, width, item.height, COLOUR.zebra)
    fill(PAGE.left, y + item.height - 1, width, 1, COLOUR.line)
    const top = y + ROW_PAD
    const column = (key) => columnX(COLUMNS.findIndex((c) => c.key === key)) + PAD
    write(String(row.sno), column('sno'), top, FONT.cell, COLOUR.grey)
    item.owner.forEach((line, i) => write(line, column('owner'), top + i * LINE, FONT.name))
    const phone = write(row.phone, column('phone'), top, FONT.cell, COLOUR.link)
    link(column('phone'), top, phone, LINE, `tel:+91${row.phone}`)
    item.address.forEach((line, i) => write(line, column('address'), top + i * LINE, FONT.cell))
    const statusColour = STATUS_COLOUR[row.status] || (row.status ? FOLLOW_UP_COLOUR : COLOUR.grey)
    item.status.forEach((line, i) => write(line, column('status'), top + i * LINE, FONT.cell, statusColour))
    item.date.forEach((line, i) => write(line, column('date'), top + i * LINE, FONT.cell, COLOUR.grey))
    const map = write('Open', column('map'), top, FONT.cell, COLOUR.link)
    link(column('map'), top, map, LINE, row.map)
    const main = Math.max(item.owner.length, item.address.length, item.status.length, item.date.length, 1)
    item.remarks.forEach((line, i) => write(line, column('owner'), top + main * LINE + 4 + i * NOTE_LINE, FONT.note, COLOUR.grey))
  }
}

// groups -> a PDF Blob. meta is { by, on, filters, count } for the header. onProgress(page, total) is called before each page is drawn.
export async function pdfBlob(groups, meta, onProgress) {
  const { jsPDF } = await import('jspdf')
  const canvas = document.createElement('canvas')
  canvas.width = PAGE.width
  canvas.height = PAGE.height
  const ctx = canvas.getContext('2d')
  const measure = (text, font) => { ctx.font = font; return ctx.measureText(text).width }
  // Numbered in the order they are printed, so the # column reads 1, 2, 3 down the sheet.
  let n = 0
  const numbered = groups.map((g) => ({ ...g, rows: g.rows.map((r) => ({ ...r, sno: ++n })) }))
  const pages = layoutPages(numbered, measure)

  const pdf = new jsPDF({ unit: 'pt', format: 'a4', compress: true })
  const scale = pdf.internal.pageSize.getWidth() / PAGE.width
  for (const [i, page] of pages.entries()) {
    onProgress?.(i + 1, pages.length)
    await new Promise((resolve) => setTimeout(resolve)) // let the screen update on slow phones
    if (i) pdf.addPage()
    const links = []
    drawPage(ctx, page, { meta, number: i + 1, total: pages.length }, (x, y, w, h, url) => links.push([x, y, w, h, url]))
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.82), 'JPEG', 0, 0, PAGE.width * scale, PAGE.height * scale, undefined, 'FAST')
    for (const [x, y, w, h, url] of links) pdf.link(x * scale, y * scale, w * scale, h * scale, { url })
  }
  return pdf.output('blob')
}
