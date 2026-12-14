// The PDF call sheet. Each A4 page is drawn on a canvas, so the phone's own text engine handles
// every script (Kannada included) with no font files, then the pages are put into a PDF.
// The library is loaded only when someone exports.

// A4 at 150 dpi. top/bottom are where content may go; the heading and page number sit outside.
export const PAGE = { width: 1240, height: 1754, left: 70, right: 1170, top: 150, bottom: 1680 }

const FAMILY = 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", "Noto Sans Kannada", sans-serif'
const FONT = {
  head: `600 26px ${FAMILY}`,
  area: `700 30px ${FAMILY}`,
  name: `700 28px ${FAMILY}`,
  text: `400 24px ${FAMILY}`,
  small: `400 20px ${FAMILY}`,
}
const LINE = 34
const AREA_HEIGHT = 56
const NOTE_GAP = 44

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

function leadBlock(row, measure) {
  const width = PAGE.right - PAGE.left
  const name = wrap(`${row.sno}. ${row.owner}`, width - 320, measure, FONT.name)
  const address = wrap(row.address, width, measure, FONT.text)
  let remarks = row.remarks ? wrap(`Remarks: ${row.remarks}`, width, measure, FONT.text) : []
  // A lead must fit on one page, so the longest remarks are cut off with a note.
  const room = Math.floor((PAGE.bottom - PAGE.top - AREA_HEIGHT - NOTE_GAP * 2 - 30) / LINE) - name.length - 1 - address.length
  if (remarks.length > room) remarks = [...remarks.slice(0, room - 1), '… more in the app']
  // name, phone line, address, remarks, two lines to write on, and a little space.
  const height = (name.length + 1 + address.length + remarks.length) * LINE + NOTE_GAP * 2 + 30
  return { kind: 'lead', row, name, address, remarks, height }
}

// Places area headings and leads on pages. A lead is never split across two pages.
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
function drawPage(ctx, page, { heading, number, total }, link) {
  const write = (text, x, y, font, colour = '#111827', align = 'left') => {
    ctx.font = font
    ctx.fillStyle = colour
    ctx.textAlign = align
    ctx.fillText(text, x, y)
    return ctx.measureText(text).width
  }
  const rule = (y, colour) => { ctx.fillStyle = colour; ctx.fillRect(PAGE.left, y, PAGE.right - PAGE.left, 2) }
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, PAGE.width, PAGE.height)
  ctx.textBaseline = 'top'

  write('ISHA call sheet', PAGE.left, 50, FONT.area)
  wrap(heading, PAGE.right - PAGE.left, (t, f) => { ctx.font = f; return ctx.measureText(t).width }, FONT.small)
    .slice(0, 2)
    .forEach((line, i) => write(line, PAGE.left, 90 + i * 24, FONT.small, '#4b5563'))
  write(`Page ${number} of ${total}`, PAGE.right, PAGE.height - 50, FONT.small, '#4b5563', 'right')

  for (const item of page.items) {
    let y = item.y
    if (item.kind === 'area') {
      write(item.text, PAGE.left, y + 8, FONT.area, '#8a6c37')
      rule(y + 48, '#c9a96c')
      continue
    }
    const { row } = item
    y += 8
    write(row.status, PAGE.right, y, FONT.text, '#4b5563', 'right')
    for (const line of item.name) { write(line, PAGE.left, y, FONT.name); y += LINE }
    const phone = write(`Phone: ${row.phone}`, PAGE.left, y, FONT.text, '#1d4ed8')
    link(PAGE.left, y, phone, LINE, `tel:+91${row.phone}`)
    const map = write('Open map', PAGE.right, y, FONT.text, '#1d4ed8', 'right')
    link(PAGE.right - map, y, map, LINE, row.map)
    y += LINE
    for (const line of [...item.address, ...item.remarks]) { write(line, PAGE.left, y, FONT.text); y += LINE }
    for (let i = 0; i < 2; i++) { y += NOTE_GAP; rule(y, '#d1d5db') }
  }
}

// groups -> a PDF Blob. onProgress(page, total) is called before each page is drawn.
export async function pdfBlob(groups, heading, onProgress) {
  const { jsPDF } = await import('jspdf')
  const canvas = document.createElement('canvas')
  canvas.width = PAGE.width
  canvas.height = PAGE.height
  const ctx = canvas.getContext('2d')
  const measure = (text, font) => { ctx.font = font; return ctx.measureText(text).width }
  const pages = layoutPages(groups, measure)

  const pdf = new jsPDF({ unit: 'pt', format: 'a4', compress: true })
  const scale = pdf.internal.pageSize.getWidth() / PAGE.width
  for (const [i, page] of pages.entries()) {
    onProgress?.(i + 1, pages.length)
    await new Promise((resolve) => setTimeout(resolve)) // let the screen update on slow phones
    if (i) pdf.addPage()
    const links = []
    drawPage(ctx, page, { heading, number: i + 1, total: pages.length }, (x, y, w, h, url) => links.push([x, y, w, h, url]))
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.82), 'JPEG', 0, 0, PAGE.width * scale, PAGE.height * scale, undefined, 'FAST')
    for (const [x, y, w, h, url] of links) pdf.link(x * scale, y * scale, w * scale, h * scale, { url })
  }
  return pdf.output('blob')
}
