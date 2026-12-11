'use client'
import { useState } from 'react'
import { STATUSES } from '@/lib/api'
import PhotoPicker from './PhotoPicker'
import SegmentedControl from './SegmentedControl'
import Icon from './Icon'
import AreaField from './AreaField'
import { refreshAreas } from '@/lib/areaCache'

const empty = { ownerName: '', phone: '', address: '', area: '', status: '', remarks: '', photos: [] }
const TONES = { Interested: 'text-ok', 'Not Interested': 'text-bad', 'Follow-up': 'text-warn' }

function check(field, form) {
  if (field === 'ownerName' && !form.ownerName.trim()) return 'Enter the owner name'
  if (field === 'phone' && !/^[6-9]\d{9}$/.test(form.phone.replace(/\D/g, '').slice(-10))) return 'Enter a valid 10-digit mobile number'
  if (field === 'address' && !form.address.trim()) return 'Enter the site address'
  if (field === 'area' && !form.area.trim()) return 'Choose or type the area'
  if (field === 'status' && !form.status) return 'Choose a status'
  return ''
}
const FIELDS = ['ownerName', 'phone', 'address', 'area', 'status']

function Section({ title, children }) {
  return (
    <section>
      <h2 className="mb-3 px-1 t-overline text-muted">{title}</h2>
      <div className="card space-y-4 p-4 sm:p-5">{children}</div>
    </section>
  )
}

// Shared by Create Lead and Edit Lead. If saving fails, everything typed stays in the form.
export default function LeadForm({ initial = empty, submitLabel, onSubmit, lockedPhotoIds }) {
  const [form, setForm] = useState({ ...empty, ...initial })
  const [errors, setErrors] = useState({})
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)

  const setValue = (field, value) => {
    const next = { ...form, [field]: value }
    setForm(next)
    // Once a field has shown an error, re-check it as the person types so it clears immediately.
    if (errors[field]) setErrors((e) => ({ ...e, [field]: check(field, next) }))
  }
  const set = (field) => (e) => setValue(field, e.target.value)
  const blur = (field) => () => setErrors((e) => ({ ...e, [field]: check(field, form) }))

  async function submit(e) {
    e.preventDefault()
    const found = Object.fromEntries(FIELDS.map((f) => [f, check(f, form)]))
    setErrors(found)
    const firstBad = FIELDS.find((f) => found[f])
    if (firstBad) {
      document.getElementById(firstBad)?.focus({ preventScroll: true })
      document.getElementById(firstBad)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    setSaving(true)
    try {
      await onSubmit(form)
      refreshAreas()
    } finally {
      setSaving(false)
    }
  }

  const err = (f) =>
    errors[f] && (
      <p id={`${f}-err`} className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-bad">
        <Icon name="info" className="h-4 w-4" /> {errors[f]}
      </p>
    )
  const aria = (f) => ({ 'aria-invalid': Boolean(errors[f]) || undefined, 'aria-describedby': errors[f] ? `${f}-err` : undefined })

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <Section title="Owner">
        <div>
          <label htmlFor="ownerName" className="label">Owner name</label>
          <input id="ownerName" className="input" autoComplete="off" autoCapitalize="words" enterKeyHint="next"
            value={form.ownerName} onChange={set('ownerName')} onBlur={blur('ownerName')} placeholder="e.g. Suresh Kumar" {...aria('ownerName')} />
          {err('ownerName')}
        </div>
        <div>
          <label htmlFor="phone" className="label">Mobile number</label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 font-semibold text-faint">+91</span>
            <input id="phone" type="tel" inputMode="numeric" maxLength={14} autoComplete="off" enterKeyHint="next" className="input pl-13 tabular-nums"
              value={form.phone} onChange={set('phone')} onBlur={blur('phone')} placeholder="10-digit number" {...aria('phone')} />
          </div>
          {err('phone')}
        </div>
        <div>
          <label htmlFor="address" className="label">Site address</label>
          <textarea id="address" rows={3} className="input resize-none" value={form.address} onChange={set('address')} onBlur={blur('address')}
            placeholder="House / site, street, area, city" {...aria('address')} />
          {err('address')}
        </div>
        <div>
          <label htmlFor="area" className="label">Area</label>
          <AreaField value={form.area} onChange={(v) => setValue('area', v)} onBlur={blur('area')}
            invalid={Boolean(errors.area)} describedBy={errors.area ? 'area-err' : undefined} />
          {err('area')}
        </div>
      </Section>

      <Section title="Visit outcome">
        <div>
          <span id="status" tabIndex={-1} className="label outline-none">Status</span>
          <SegmentedControl name="status" options={STATUSES} value={form.status} onChange={(v) => setValue('status', v)} invalid={Boolean(errors.status)} tones={TONES} />
          {err('status')}
        </div>
        <div>
          <label htmlFor="remarks" className="label">Remarks <span className="font-normal text-faint">(optional)</span></label>
          <textarea id="remarks" rows={3} className="input resize-none" value={form.remarks} onChange={set('remarks')}
            placeholder="Requirements, budget, best time to call…" />
        </div>
      </Section>

      <Section title="Site photos">
        <PhotoPicker photos={form.photos} onChange={(update) => setForm((f) => ({ ...f, photos: update(f.photos) }))} onBusyChange={setUploading} lockedIds={lockedPhotoIds} />
      </Section>

      {/* Save bar: pinned to the bottom on phones, inline on desktops */}
      <div className="glass fixed inset-x-0 bottom-0 z-30 px-4 pt-3 pb-[max(0.875rem,var(--safe-bottom))] shadow-[0_-0.5px_0_var(--line)] lg:static lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-none">
        <div className="mx-auto max-w-xl lg:max-w-none">
          <button type="submit" className="btn-primary h-13 w-full text-base" disabled={saving || uploading}>
            {saving ? 'Saving…' : uploading ? 'Uploading photos…' : (<><Icon name="check" /> {submitLabel}</>)}
          </button>
        </div>
      </div>
    </form>
  )
}
