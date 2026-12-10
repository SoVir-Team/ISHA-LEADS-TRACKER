import { useState } from 'react'
import { STATUSES } from '../api'
import PhotoPicker from './PhotoPicker'

const empty = { ownerName: '', phone: '', address: '', status: '', remarks: '', photos: [] }

// Shared by Create Lead and Edit Lead. If saving fails, everything typed stays in the form.
export default function LeadForm({ initial = empty, submitLabel, onSubmit }) {
  const [form, setForm] = useState({ ...empty, ...initial })
  const [errors, setErrors] = useState({})
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))

  function validate() {
    const e = {}
    if (!form.ownerName.trim()) e.ownerName = 'Enter the owner name'
    const digits = form.phone.replace(/\D/g, '').slice(-10)
    if (!/^[6-9]\d{9}$/.test(digits)) e.phone = 'Enter a valid 10-digit mobile number'
    if (!form.address.trim()) e.address = 'Enter the address'
    if (!form.status) e.status = 'Choose a status'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function submit(e) {
    e.preventDefault()
    if (!validate()) return
    setSaving(true)
    try {
      await onSubmit(form)
    } finally {
      setSaving(false)
    }
  }

  const err = (f) => errors[f] && <p className="mt-1 text-sm font-semibold text-rose-600">{errors[f]}</p>

  return (
    <form onSubmit={submit} noValidate className="card space-y-5 p-5 sm:p-6">
      <div>
        <label htmlFor="ownerName" className="label">Owner name *</label>
        <input id="ownerName" className="input" autoComplete="off" value={form.ownerName} onChange={set('ownerName')} placeholder="e.g. Suresh Kumar" />
        {err('ownerName')}
      </div>

      <div>
        <label htmlFor="phone" className="label">Phone number *</label>
        <input id="phone" type="tel" inputMode="numeric" maxLength={14} autoComplete="off" className="input"
          value={form.phone} onChange={set('phone')} placeholder="10-digit mobile number" />
        {err('phone')}
      </div>

      <div>
        <label htmlFor="address" className="label">Site address *</label>
        <textarea id="address" rows={3} className="input resize-y" value={form.address} onChange={set('address')} placeholder="House / site, street, area, city" />
        {err('address')}
      </div>

      <fieldset>
        <legend className="label">Status *</legend>
        <div className="grid grid-cols-3 gap-2">
          {STATUSES.map((s) => (
            <label key={s}
              className={`flex cursor-pointer items-center justify-center rounded-xl border px-2 py-3 text-center text-sm font-bold transition ${
                form.status === s ? 'border-navy bg-navy text-white' : 'border-slate-300 bg-white text-ink hover:border-navy/50'
              }`}>
              <input type="radio" name="status" value={s} checked={form.status === s} onChange={set('status')} className="sr-only" />
              {s}
            </label>
          ))}
        </div>
        {err('status')}
      </fieldset>

      <div>
        <label htmlFor="remarks" className="label">Other remarks</label>
        <textarea id="remarks" rows={3} className="input resize-y" value={form.remarks} onChange={set('remarks')}
          placeholder="Requirements, budget, best time to call…" />
      </div>

      <div>
        <span className="label">Photos</span>
        <PhotoPicker photos={form.photos} onChange={(update) => setForm((f) => ({ ...f, photos: update(f.photos) }))} onBusyChange={setUploading} />
      </div>

      <button type="submit" className="btn-primary w-full py-3.5 text-lg" disabled={saving || uploading}>
        {saving ? 'Saving…' : uploading ? 'Waiting for photos…' : submitLabel}
      </button>
    </form>
  )
}
