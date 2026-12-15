'use client'
import { useEffect, useRef, useState } from 'react'
import { api, haptic } from '@/lib/api'
import { excelBlob } from '@/lib/excelFile'
import { pdfBlob } from '@/lib/pdfFile'
import { dayLabel, describeFilters, exportFileName, exportRows, groupByArea } from '@/lib/exportData'
import { canShareFile, downloadBlob, shareOrDownload } from '@/lib/saveFile'
import { rangeDays, resolveExportRange } from '@/lib/dateRange'
import { useAuth } from '@/context/AuthContext'
import DateRangeBar from './DateRangeBar'
import Sheet from './Sheet'
import Icon from './Icon'

const FORMATS = { xlsx: { label: 'Excel file', detail: 'Rows and columns, with map links' }, pdf: { label: 'PDF file', detail: 'Call sheet grouped by area, ready to print' } }

const Spinner = () => (
  <span className="h-5 w-5 shrink-0 animate-[spin_0.8s_linear_infinite] rounded-full border-2 border-gold/25 border-t-gold motion-reduce:animate-none" aria-hidden="true" />
)

// The Export button on My Leads and All Leads, and its sheet. `filters` are the ones the list is
// showing (only the ones that are set), so the file holds exactly those leads, every page of them.
// The first thing shown is the confirmation of exactly what will be exported. Staff who have chosen
// no dates get the last 30 days (they can change that); staff are limited to 31 days. Then Excel or PDF.
// `onRange({ from, to })` changes the dates on the page behind the sheet.
export default function ExportSheet({ scope, filters, total, onRange }) {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [note, setNote] = useState('')
  const [picked, setPicked] = useState(null) // "use the latest 31 days", for the page dates it was offered for
  const [editing, setEditing] = useState(false) // the date choices are showing in the sheet
  const [count, setCount] = useState(null) // leads in the dates that will be exported
  const [working, setWorking] = useState('') // the message while a file is being made
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const run = useRef(0) // closing the sheet abandons a file still being made

  // The dates this export will really use.
  const { from = '', to = '' } = filters
  const resolved = resolveExportRange(user?.role, from, to)
  const offer = picked && picked.key === `${from}|${to}` ? picked : null
  const range = offer || (resolved.source === 'default' || resolved.source === 'chosen' ? resolved : null)
  const used = range ? { ...filters, ...(range.from ? { from: range.from } : {}), ...(range.to ? { to: range.to } : {}) } : filters
  if (range && !range.from) delete used.from
  if (range && !range.to) delete used.to
  const changed = Boolean(range) && (range.from !== from || range.to !== to)

  // The list behind the page shows its own total; for dates the page isn't showing, ask for that count.
  const countKey = open && changed ? JSON.stringify(used) : ''
  useEffect(() => {
    if (!countKey) { setCount(null); return }
    let current = true
    setCount(null)
    const { staffName, ...query } = JSON.parse(countKey) // eslint-disable-line no-unused-vars
    api(`/leads/mine?${new URLSearchParams(query)}`).then((d) => current && setCount(d.total)).catch(() => current && setCount(-1))
    return () => { current = false }
  }, [countKey])
  const leads = changed ? count : total

  const reset = () => { run.current++; setWorking(''); setFile(null); setError(''); setNote('') }
  const close = () => { reset(); setConfirmed(false); setPicked(null); setEditing(false); setOpen(false) }

  async function make(format) {
    reset()
    const mine = run.current
    setWorking('Getting the leads…')
    try {
      const data = await api('/leads/export', { method: 'POST', body: { ...used, scope, format } })
      const rows = exportRows(data.items, window.location.origin)
      const made = new Date(data.exportedAt)
      const heading = `ISHA confidential - exported by ${data.exportedBy} on ${dayLabel(made)} - ${describeFilters(used)}`
      setWorking('Preparing the file…')
      const blob = format === 'xlsx'
        ? await excelBlob(rows, heading)
        : await pdfBlob(groupByArea(rows), { by: data.exportedBy, on: dayLabel(made), filters: describeFilters(used), count: rows.length }, (page, pages) => {
            if (run.current !== mine) throw new Error('cancelled')
            setWorking(`Preparing page ${page} of ${pages}…`)
          })
      if (run.current !== mine) return
      setFile(new File([blob], exportFileName(used, made, format), { type: blob.type }))
      haptic(20)
    } catch (err) {
      if (run.current !== mine) return
      // API errors carry a status and a plain message; anything else is the file not being made.
      setError(err.status !== undefined ? err.message : "Couldn't prepare the file. Check your connection and try again.")
    }
    if (run.current === mine) setWorking('')
  }

  // If this device can't share the file, it is saved instead, so the person is never stuck.
  const share = async () => {
    if (await shareOrDownload(file) === 'downloaded') setNote("Sharing isn't available for this file here, so it was saved to your Downloads instead.")
  }

  const others = describeFilters({ ...used, from: '', to: '' })
  const days = range?.from && range?.to ? rangeDays(range.from, range.to) : 0
  const when = range?.from && range?.to ? `${dayLabel(range.from)} to ${dayLabel(range.to)} (${days} day${days === 1 ? '' : 's'})` : 'All dates'
  const noLeads = leads === 0 || leads === -1

  return (
    <>
      <button type="button" onClick={() => { reset(); setConfirmed(false); setPicked(null); setEditing(false); setOpen(true) }} disabled={!total}
        className="btn-plain h-11 min-h-0 w-11 px-0 sm:w-auto sm:px-4" aria-label="Export" title="Export to Excel or PDF">
        <Icon name="download" className="h-[1.125rem] w-[1.125rem]" />
        <span className="hidden text-sm sm:inline">Export</span>
      </button>

      <Sheet open={open} onClose={close} title="Export leads"
        description={range ? `${leads ?? '…'} lead${leads === 1 ? '' : 's'} · ${describeFilters(used)}` : describeFilters(filters)}>
        <div aria-live="polite" className="space-y-2.5">
          {working ? (
            <p className="flex items-center justify-center gap-3 py-6 font-medium"><Spinner /> {working}</p>
          ) : !confirmed ? (
            <>
              {!range ? (
                <>
                  <p role="alert" className="flex items-start gap-1.5 text-sm font-medium text-bad">
                    <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0" /> {resolved.problem}
                  </p>
                  {resolved.suggestion && (
                    <button type="button" className="btn-plain w-full"
                      onClick={() => setPicked({ ...resolved.suggestion, key: `${from}|${to}` })}>
                      Use the latest 31 days ({dayLabel(resolved.suggestion.from)} to {dayLabel(resolved.suggestion.to)})
                    </button>
                  )}
                  {onRange && <DateRangeBar from={from} to={to} onChange={onRange} scroll={false} allowAny={user?.role === 'admin'} />}
                </>
              ) : (
                <>
                  <div className="rounded-2xl bg-surface-2 p-4 ring-1 ring-line">
                    <p className="font-semibold">
                      {range.from && range.to ? `Are you sure you want the data from ${dayLabel(range.from)} to ${dayLabel(range.to)}?` : 'Are you sure you want this data?'}
                    </p>
                    <dl className="mt-2 space-y-1 text-sm">
                      <div className="flex gap-2"><dt className="w-20 shrink-0 text-muted">Leads</dt><dd className="min-w-0 font-medium">{leads === null ? '…' : leads === -1 ? '?' : leads}{scope === 'mine' ? ' (your own)' : ' (whole team)'}</dd></div>
                      <div className="flex gap-2"><dt className="w-20 shrink-0 text-muted">Dates</dt><dd className="min-w-0 break-words font-medium">{when}</dd></div>
                      {others !== 'All leads' && <div className="flex gap-2"><dt className="w-20 shrink-0 text-muted">Filters</dt><dd className="min-w-0 break-words font-medium">{others}</dd></div>}
                    </dl>
                    {resolved.source === 'default' && !offer && <p className="mt-2 text-xs text-muted">You didn't choose dates, so the last 30 days are used.</p>}
                    {offer && <p className="mt-2 text-xs text-muted">Staff can export up to 31 days at a time.</p>}
                    {leads === 0 && <p role="alert" className="mt-2 text-sm font-medium text-bad">There are no leads in these dates.</p>}
                    {leads === -1 && <p role="alert" className="mt-2 text-sm font-medium text-bad">Couldn't count the leads. Check your connection.</p>}
                    {onRange && (
                      <button type="button" className="mt-2 text-sm font-medium text-gold-strong underline underline-offset-2" onClick={() => setEditing((v) => !v)} aria-expanded={editing}>
                        {editing ? 'Hide dates' : 'Change dates'}
                      </button>
                    )}
                  </div>
                  {editing && onRange && <DateRangeBar from={from} to={to} onChange={onRange} scroll={false} allowAny={user?.role === 'admin'} />}
                </>
              )}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button type="button" onClick={close} className="btn-plain">Cancel</button>
                <button type="button" onClick={() => setConfirmed(true)} disabled={!range || leads === null || noLeads} className="btn-primary">Yes, continue</button>
              </div>
            </>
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
          {note && <p role="status" className="flex items-start gap-1.5 text-sm text-muted"><Icon name="info" className="mt-0.5 h-4 w-4 shrink-0" /> {note}</p>}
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
