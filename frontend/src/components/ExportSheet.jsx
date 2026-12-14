'use client'
import { useRef, useState } from 'react'
import { api, haptic } from '@/lib/api'
import { excelBlob } from '@/lib/excelFile'
import { pdfBlob } from '@/lib/pdfFile'
import { dayLabel, describeFilters, exportFileName, exportRows, groupByArea } from '@/lib/exportData'
import { canShareFile, downloadBlob, shareFile } from '@/lib/saveFile'
import Sheet from './Sheet'
import Icon from './Icon'

const FORMATS = { xlsx: { label: 'Excel file', detail: 'Rows and columns, with map links' }, pdf: { label: 'PDF file', detail: 'Call sheet grouped by area, ready to print' } }

const Spinner = () => (
  <span className="h-5 w-5 shrink-0 animate-[spin_0.8s_linear_infinite] rounded-full border-2 border-gold/25 border-t-gold motion-reduce:animate-none" aria-hidden="true" />
)

// The Export button on My Leads and All Leads, and its sheet. `filters` are the ones the list is
// showing (only the ones that are set), so the file holds exactly those leads, every page of them.
export default function ExportSheet({ scope, filters, total }) {
  const [open, setOpen] = useState(false)
  const [working, setWorking] = useState('') // the message while a file is being made
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const run = useRef(0) // closing the sheet abandons a file still being made

  const reset = () => { run.current++; setWorking(''); setFile(null); setError('') }
  const close = () => { reset(); setOpen(false) }

  async function make(format) {
    reset()
    const mine = run.current
    setWorking('Getting the leads…')
    try {
      const data = await api('/leads/export', { method: 'POST', body: { ...filters, scope, format } })
      const rows = exportRows(data.items, window.location.origin)
      const made = new Date(data.exportedAt)
      const heading = `ISHA confidential - exported by ${data.exportedBy} on ${dayLabel(made)} - ${describeFilters(filters)}`
      setWorking('Preparing the file…')
      const blob = format === 'xlsx'
        ? await excelBlob(rows, heading)
        : await pdfBlob(groupByArea(rows), heading, (page, pages) => {
            if (run.current !== mine) throw new Error('cancelled')
            setWorking(`Preparing page ${page} of ${pages}…`)
          })
      if (run.current !== mine) return
      setFile(new File([blob], exportFileName(filters, made, format), { type: blob.type }))
      haptic(20)
    } catch (err) {
      if (run.current !== mine) return
      // API errors carry a status and a plain message; anything else is the file not being made.
      setError(err.status !== undefined ? err.message : "Couldn't prepare the file. Check your connection and try again.")
    }
    if (run.current === mine) setWorking('')
  }

  const share = () => shareFile(file).catch(() => setError("This phone couldn't share the file. Use Download instead."))

  return (
    <>
      <button type="button" onClick={() => { reset(); setOpen(true) }} disabled={!total}
        className="btn-plain h-11 min-h-0 w-11 px-0 sm:w-auto sm:px-4" aria-label="Export" title="Export to Excel or PDF">
        <Icon name="download" className="h-[1.125rem] w-[1.125rem]" />
        <span className="hidden text-sm sm:inline">Export</span>
      </button>

      <Sheet open={open} onClose={close} title="Export leads"
        description={`${total || 0} lead${total === 1 ? '' : 's'} · ${describeFilters(filters)}`}>
        <div aria-live="polite" className="space-y-2.5">
          {working ? (
            <p className="flex items-center justify-center gap-3 py-6 font-medium"><Spinner /> {working}</p>
          ) : file ? (
            <>
              <p className="break-words text-center text-sm text-muted">{file.name}</p>
              {canShareFile(file) && (
                <button type="button" onClick={share} className="btn-primary w-full"><Icon name="share" className="h-5 w-5" /> Share</button>
              )}
              <button type="button" onClick={() => downloadBlob(file, file.name)} className={`w-full ${canShareFile(file) ? 'btn-plain' : 'btn-primary'}`}>
                <Icon name="download" className="h-5 w-5" /> Download
              </button>
              <button type="button" onClick={reset} className="btn-plain w-full">Choose another format</button>
            </>
          ) : (
            Object.entries(FORMATS).map(([format, { label, detail }]) => (
              <button key={format} type="button" onClick={() => make(format)}
                className="pressable flex w-full items-center gap-3.5 rounded-2xl bg-surface-2 px-4 py-3.5 text-left ring-1 ring-line">
                <Icon name={format === 'pdf' ? 'note' : 'list'} className="h-6 w-6 shrink-0 text-gold-strong" />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{label}</span>
                  <span className="block t-caption text-muted">{detail}</span>
                </span>
              </button>
            ))
          )}
          {error && (
            <p role="alert" className="flex items-start gap-1.5 text-sm font-medium text-bad">
              <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0" /> {error}
            </p>
          )}
          <p className="pt-1 text-center t-caption text-faint">Customer details are private. Each export is recorded.</p>
        </div>
      </Sheet>
    </>
  )
}
