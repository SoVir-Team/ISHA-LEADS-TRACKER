'use client'
import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { api } from '@/lib/api'
import { getCurrentPosition, locationErrorMessage, readPaste, toPosition } from '@/lib/location'
import Icon from './Icon'

const LABELS = { idle: 'Current location', locating: 'Locating…', looking: 'Finding address…' }
const PASTE_ERROR = "That isn't a Google Maps link. In Maps, press and hold the exact spot, tap Share, then Copy link."

const Spinner = () => (
  <span className="h-4 w-4 shrink-0 animate-[spin_0.8s_linear_infinite] rounded-full motion-reduce:animate-none border-2 border-gold/25 border-t-gold" aria-hidden="true" />
)

// Two ways to set the site pin, both ending in the same address lookup:
// - "Current location" reads the phone's position (the permission prompt appears only on tap).
// - "Maps" opens Google Maps (mapsHref); staff copy the point there and paste it back here.
//   It is a plain link, so it is always shown and never disabled, and it can be used again to fix a pin.
// onFound({ address, area, location, accuracy }); address is '' when only the pin could be found.
// If location is blocked for the app, the browser won't ask again by itself, so we show a way back:
// Chrome's own <geolocation> button where it exists (it can ask again), otherwise the steps.
export default function UseLocationButton({ onFound, mapsHref, onOpenMaps }) {
  const [supported, setSupported] = useState(false)
  const [step, setStep] = useState('idle')
  const [source, setSource] = useState('gps') // which button started the lookup: 'gps' or 'paste'
  const [blocked, setBlocked] = useState(false)
  const [pasteOpen, setPasteOpen] = useState(false)

  // Checked after mount: the page is pre-rendered without a browser.
  useEffect(() => {
    setSupported('geolocation' in navigator)
    let status
    const update = () => setBlocked(status.state === 'denied')
    navigator.permissions?.query({ name: 'geolocation' })
      .then((s) => { status = s; update(); s.addEventListener('change', update) })
      .catch(() => {}) // older browsers: we find out on tap instead
    return () => status?.removeEventListener('change', update)
  }, [])

  async function lookup(position, from = 'gps') {
    if (from === 'gps') setBlocked(false)
    setSource(from)
    setStep('looking')
    const location = { lat: position.lat, lng: position.lng }
    try {
      const { address, area } = await api(`/address?lat=${location.lat}&lng=${location.lng}`)
      onFound({ address, area, location, accuracy: position.accuracy })
    } catch (err) {
      // The pin is still worth keeping for the Map button.
      onFound({ address: '', area: '', location, accuracy: position.accuracy })
      toast.error(err.message)
    } finally {
      setStep('idle')
    }
  }

  // A Plus Code is turned into numbers by the server first. Throws if it can't be placed.
  async function lookupPlusCode(plus) {
    setSource('paste')
    setStep('looking')
    let point
    try {
      point = await api(`/address/plus-code?${new URLSearchParams(plus)}`)
    } catch (err) {
      setStep('idle')
      throw err
    }
    await lookup({ ...point, accuracy: 0 }, 'paste')
  }

  // A Google Maps link is opened by the server (it follows short share links). Throws if it can't be read.
  async function resolveLink(link) {
    setSource('paste')
    setStep('looking')
    try {
      return await api(`/address/maps-link?${new URLSearchParams({ url: link })}`)
    } finally {
      setStep('idle')
    }
  }

  async function locate() {
    setSource('gps')
    setStep('locating')
    let position
    try {
      position = await getCurrentPosition()
    } catch (err) {
      setStep('idle')
      if (err?.code === 1) setBlocked(true)
      else toast.error(locationErrorMessage(err))
      return
    }
    await lookup(position)
  }

  const busy = step !== 'idle'
  // A pasted point's lookup doesn't touch location, so the help card stays while it runs.
  const showHelp = supported && blocked && !(busy && source === 'gps')
  const showGps = supported && !showHelp
  return (
    <div className="mt-2">
      {showHelp && <BlockedHelp onPosition={(p) => lookup(p, 'gps')} onRetry={locate} />}
      <div className={`grid gap-2 ${showGps ? 'grid-cols-2' : ''} ${showHelp ? 'mt-2' : ''}`}>
        {showGps && (
          <button type="button" onClick={locate} disabled={busy} aria-live="polite"
            className="btn-plain h-11 w-full px-3 text-[15px] whitespace-nowrap disabled:opacity-100">
            {busy && source === 'gps' ? <Spinner /> : <Icon name="pin" className="h-4.5 w-4.5 shrink-0 text-gold" />}
            {source === 'gps' ? LABELS[step] : LABELS.idle}
          </button>
        )}
        <a href={mapsHref} target="_blank" rel="noopener noreferrer" onClick={() => { setPasteOpen(true); onOpenMaps?.() }}
          className="btn-plain h-11 w-full px-3 text-[15px] whitespace-nowrap">
          <Icon name="map" className="h-4.5 w-4.5 shrink-0 text-gold" /> Maps
        </a>
      </div>
      {pasteOpen && (
        <PasteFromMaps busy={busy} looking={busy && source === 'paste'} onClose={() => setPasteOpen(false)}
          onPoint={(point) => lookup({ lat: point.lat, lng: point.lng, accuracy: 0 }, 'paste')} onPlusCode={lookupPlusCode} onResolve={resolveLink} />
      )}
      <p className="mt-1.5 text-center text-xs text-faint">
        Address lookup by{' '}
        <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Geoapify</a>
      </p>
    </div>
  )
}

// The same three steps on every phone and computer: pin the spot, Share, Copy link.
const STEPS = [
  ['map', <>Press and hold the exact spot until a red pin appears.</>],
  ['share', <>Tap <b className="text-fg">Share</b>, then <b className="text-fg">Copy link</b>.</>],
  ['copy', <>Come back here and tap <b className="text-fg">Paste</b>.</>],
]

// Where staff paste what they copied in Google Maps: a Share link (best), or numbers or a Plus Code.
// Typing works too (used on Enter or the button). A wrong paste keeps the row open with a message,
// so they can try again straight away. A link to a named place asks first, because a place can be
// a whole village.
function PasteFromMaps({ busy, looking, onPoint, onPlusCode, onResolve, onClose }) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [hint, setHint] = useState(false)
  const [place, setPlace] = useState(null) // a named place waiting for a yes: { lat, lng, name }
  const input = useRef(null)

  async function finish(point) {
    await onPoint(point)
    setText('')
    setPlace(null)
    onClose()
  }

  async function use(value) {
    if (!value.trim()) return
    const read = readPaste(value)
    if (read.type === 'none') return setError(PASTE_ERROR)
    setError('')
    setPlace(null)
    try {
      if (read.type === 'point') return await finish(read.point)
      if (read.type === 'plus') {
        await onPlusCode(read.plus)
        setText('')
        return onClose()
      }
      const spot = await onResolve(read.link)
      if (spot.kind === 'place') return setPlace(spot)
      await finish(spot)
    } catch (err) {
      setError(err.message)
    }
  }

  async function paste() {
    if (busy) return
    if (text.trim()) return use(text)
    let copied = ''
    try { copied = (await navigator.clipboard?.readText()) || '' } catch { /* blocked: paste by hand */ }
    if (copied.trim()) {
      setText(copied)
      return use(copied)
    }
    setHint(true)
    input.current?.focus()
  }

  return (
    <div className="mt-2 rounded-2xl bg-surface-2 p-3 ring-1 ring-line">
      <p className="text-xs font-semibold">In Google Maps</p>
      <ol className="mt-2 space-y-2">
        {STEPS.map(([icon, words], i) => (
          <li key={icon} className="flex items-start gap-2.5 text-[13px] leading-snug text-muted">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface text-gold-strong ring-1 ring-line">
              <Icon name={icon} className="h-4 w-4" />
            </span>
            <span className="min-w-0 pt-1"><b className="text-fg">{i + 1}.</b> {words}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-xs text-faint">
        On a computer: click the spot, then Share, then Copy link. Numbers (like 13.6251, 74.6903) or a Plus Code also work.
      </p>
      <div className="mt-2.5 flex gap-2">
        <label htmlFor="maps-paste" className="sr-only">What you copied from Google Maps</label>
        <input id="maps-paste" ref={input} className="input min-w-0 flex-1 py-2.5" placeholder="Paste the copied link" value={text} disabled={busy}
          inputMode="text" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="done"
          aria-invalid={Boolean(error) || undefined} aria-describedby={error ? 'maps-paste-err' : hint ? 'maps-paste-hint' : undefined}
          onChange={(e) => { setText(e.target.value); setError(''); setPlace(null) }}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData('text')
            if (!pasted) return
            e.preventDefault()
            setText(pasted)
            use(pasted)
          }}
          onKeyDown={(e) => {
            // Enter would otherwise submit the whole lead form.
            if (e.key === 'Enter') { e.preventDefault(); use(text) }
          }} />
        <button type="button" onClick={paste} disabled={busy} aria-live="polite" className="btn-plain h-11 shrink-0 px-4 text-[15px] disabled:opacity-100">
          {looking ? <Spinner /> : <Icon name="copy" className="h-4.5 w-4.5 text-gold" />}
          {looking ? 'Finding…' : text.trim() ? 'Use' : 'Paste'}
        </button>
      </div>
      {error ? (
        <p id="maps-paste-err" className="mt-1.5 flex items-start gap-1.5 text-sm font-medium text-bad">
          <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0" /> {error}
        </p>
      ) : hint && !text && (
        <p id="maps-paste-hint" className="mt-1.5 text-xs text-muted">Long-press the box above and tap Paste.</p>
      )}
      {place && (
        <div role="alert" className="mt-2.5 rounded-xl bg-surface p-3 text-sm ring-1 ring-line">
          <p className="font-semibold">
            {place.name ? `“${place.name}” is a place name` : 'This link shows a map area'}, not a pinned spot.
          </p>
          <p className="mt-1 text-muted">
            The pin could be a street or more from the client. For the exact spot, go back to Maps, press and hold it, then Share and Copy link.
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <button type="button" className="btn-plain h-11 px-2 text-[15px]" onClick={() => { setPlace(null); setText(''); input.current?.focus() }}>Try again</button>
            <button type="button" className="btn-plain h-11 px-2 text-[15px]" disabled={busy} onClick={() => finish(place)}>Use it anyway</button>
          </div>
        </div>
      )}
    </div>
  )
}

function BlockedHelp({ onPosition, onRetry }) {
  const [chrome, setChrome] = useState(false)
  useEffect(() => setChrome('HTMLGeolocationElement' in window), [])
  return (
    <div role="status" className="rounded-2xl bg-surface-2 p-4 text-sm ring-1 ring-line">
      <p className="flex items-center gap-2 font-semibold">
        <Icon name="info" className="h-4.5 w-4.5 shrink-0 text-gold" /> Location is turned off for this app
      </p>
      {chrome ? (
        <>
          <p className="mt-1.5 text-muted">Tap the button below and choose to allow location.</p>
          <ChromeLocationButton onPosition={onPosition} />
        </>
      ) : (
        <>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">
            <li><b className="text-fg">Android:</b> open Chrome, tap ⋮ → Settings → Site settings → Location → <b className="break-all text-fg">{window.location.host}</b> → Allow.</li>
            <li><b className="text-fg">iPhone:</b> Settings → Privacy &amp; Security → Location Services → Safari Websites → While Using the App.</li>
          </ol>
          <button type="button" onClick={onRetry} className="btn-plain mt-3 h-11 w-full text-[15px]">
            <Icon name="refresh" className="h-4.5 w-4.5 text-gold" /> Try again
          </button>
        </>
      )}
    </div>
  )
}

// Chrome 144+'s <geolocation> element. The browser draws its label, and because a real tap on it is
// guaranteed, Chrome may ask for location again even after it was blocked. React doesn't know this
// tag, so it's created by hand.
function ChromeLocationButton({ onPosition }) {
  const box = useRef(null)
  const handler = useRef(onPosition)
  handler.current = onPosition
  useEffect(() => {
    const el = document.createElement('geolocation')
    el.setAttribute('accuracymode', 'precise')
    // Chrome needs a solid background and readable contrast before it will show the button.
    Object.assign(el.style, { background: '#0f1b2d', color: '#faf7f0', borderRadius: '9999px', padding: '0.625rem 1.25rem', fontSize: '15px' })
    el.addEventListener('location', () => {
      if (el.position) handler.current(toPosition(el.position.coords))
      else if (el.error) toast.error(locationErrorMessage(el.error))
    })
    box.current.append(el)
    return () => el.remove()
  }, [])
  return <div ref={box} className="mt-3 flex justify-center" />
}
