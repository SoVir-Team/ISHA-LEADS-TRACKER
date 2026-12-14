'use client'
import { useEffect, useState } from 'react'
import { STATUSES, haptic } from '@/lib/api'
import PhotoPicker from './PhotoPicker'
import { TONES } from '@/lib/statuses'
import Icon from './Icon'
import AreaField from './AreaField'
import { refreshAreas } from '@/lib/areaCache'
import toast from 'react-hot-toast'
import UseLocationButton from './UseLocationButton'
import { mapsPickHref } from '@/lib/location'

// While staff are in Google Maps, a low-memory phone may reload the app. What they typed is kept
// for a while in this tab only (sessionStorage), and put back once when the form opens again.
const DRAFT_MAX_AGE = 2 * 60 * 60 * 1000
const draftStore = {
  save(id, form) { try { sessionStorage.setItem(id, JSON.stringify({ form, savedAt: Date.now() })) } catch { /* storage full or off */ } },
  take(id) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(id))
      sessionStorage.removeItem(id)
      return saved && Date.now() - saved.savedAt < DRAFT_MAX_AGE ? saved.form : null
    } catch { return null }
  },
  drop(id) { try { sessionStorage.removeItem(id) } catch { /* nothing to drop */ } },
}

const empty ={ ownerName: '', phone: '', address: '', area: '', status: '', remarks: '', photos: [], location: null }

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
// draftKey ('new' or the lead id) names the saved draft, so one lead's draft never opens on another.
export default function LeadForm({ initial = empty, submitLabel, onSubmit, lockedPhotoIds, draftKey }) {
  const [form, setForm] = useState({ ...empty, ...initial })
  const [errors, setErrors] = useState({})
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const draftId = draftKey ? `lead-draft:${draftKey}` : null
  // Its Undo only works on this form, so the message goes when the form does (saved or left).
  useEffect(() => () => toast.dismiss('address-filled'), [])
  // A draft is only still there if the page was reloaded while staff were in Google Maps:
  // leaving the form normally (or saving) removes it.
  useEffect(() => {
    if (!draftId) return
    const draft = draftStore.take(draftId)
    if (draft) {
      setForm({ ...empty, ...draft })
      toast("Restored what you'd typed", { id: 'draft-restored', duration: 4000, icon: <Icon name="undo" className="h-5 w-5 text-gold" /> })
    }
    return () => draftStore.drop(draftId)
  }, [draftId])

  const setValue = (field, value) => {
    const next = { ...form, [field]: value }
    setForm(next)
    // Once a field has shown an error, re-check it as the person types so it clears immediately.
    if (errors[field]) setErrors((e) => ({ ...e, [field]: check(field, next) }))
  }
  const set = (field) => (e) => setValue(field, e.target.value)
  const blur = (field) => () => setErrors((e) => ({ ...e, [field]: check(field, form) }))

  // From "Current location" or a point pasted from Google Maps: fill the address (staff can still
  // edit it), the Area only if it's empty, and the pin. Undo puts back exactly what was there.
  function fillFromLocation({ address, area, location, accuracy }) {
    // Lookup failed: still take the new point. There is no Remove pin, so the newest point is how a
    // wrong pin gets corrected. The address is left for staff to type.
    if (!address) return setForm((f) => ({ ...f, location }))
    let before
    setForm((f) => {
      before = { address: f.address, area: f.area, location: f.location }
      return { ...f, location, address, ...(area && !f.area.trim() && { area }) }
    })
    // An Area error only shows while Area is empty, so a returned area fills it.
    setErrors((e) => ({ ...e, address: '', area: area ? '' : e.area }))
    haptic(10)
    toast(
      (t) => (
        <span className="flex items-center gap-3">
          <span>{accuracy > 200 ? 'Location is approximate. Please check the address.' : 'Address filled'}</span>
          <button type="button" className="-my-1 -mr-2 shrink-0 rounded-full bg-fg px-3.5 py-1.5 font-medium text-bg active:scale-95"
            onClick={() => { toast.dismiss(t.id); setForm((f) => ({ ...f, ...before })) }}>
            Undo
          </button>
        </span>
      ),
      { id: 'address-filled', duration: 8000, icon: <Icon name="pin" className="h-5 w-5 text-gold" /> }
    )
  }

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
          <input id="ownerName" maxLength={100} className="input" autoComplete="off" autoCapitalize="words" enterKeyHint="next"
            value={form.ownerName} onChange={set('ownerName')} onBlur={blur('ownerName')} placeholder="e.g. Suresh Kumar" {...aria('ownerName')} />
          {err('ownerName')}
        </div>
        <div>
          <label htmlFor="phone" className="label">Mobile number</label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 font-semibold text-faint">+91</span>
            <input id="phone" type="tel" inputMode="numeric" maxLength={20} autoComplete="off" enterKeyHint="next" className="input pl-13 tabular-nums"
              value={form.phone} onChange={set('phone')} onBlur={blur('phone')} placeholder="10-digit number" {...aria('phone')} />
          </div>
          {err('phone')}
        </div>
        <div>
          <label htmlFor="address" className="label">Site address</label>
          <textarea id="address" rows={3} maxLength={500} className="input resize-none" value={form.address} onChange={set('address')} onBlur={blur('address')}
            placeholder="House / site, street, area, city" {...aria('address')} />
          {err('address')}
          <UseLocationButton onFound={fillFromLocation} mapsHref={mapsPickHref(form)}
            onOpenMaps={() => draftId && draftStore.save(draftId, form)} />
          {form.location && (
            <p className="mt-1 flex items-center justify-center gap-1.5 text-xs text-muted">
              <Icon name="map" className="h-3.5 w-3.5" /> Site pin saved: Map opens this exact spot.
            </p>
          )}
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
          <div role="radiogroup" aria-labelledby="status" aria-invalid={Boolean(errors.status) || undefined} className="grid grid-cols-2 gap-2">
            {STATUSES.map((s) => {
              const on = form.status === s
              return (
                <label key={s}
                  className={`pressable flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl px-2 text-center text-sm font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-gold ${
                    on ? `${TONES[s].bg} ${TONES[s].text} ring-2 ring-current` : `bg-surface-2 text-muted ring-1 ${errors.status ? 'ring-bad' : 'ring-line'}`
                  }`}>
                  <input type="radio" name="status" value={s} checked={on} onChange={() => setValue('status', s)} className="sr-only" />
                  <span className={`h-[7px] w-[7px] shrink-0 rounded-full ${TONES[s].dot}`} aria-hidden="true" />
                  {s}
                </label>
              )
            })}
          </div>
          {err('status')}
        </div>
        <div>
          <label htmlFor="remarks" className="label">Remarks <span className="font-normal text-faint">(optional)</span></label>
          <textarea id="remarks" rows={3} maxLength={2000} className="input resize-none" value={form.remarks} onChange={set('remarks')}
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
