'use client'
import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { api } from '@/lib/api'
import { getCurrentPosition, locationErrorMessage, toPosition } from '@/lib/location'
import Icon from './Icon'

const LABELS = { idle: 'Use my current location', locating: 'Finding your location…', looking: 'Looking up the address…' }

// Reads the phone's position (the permission prompt appears only on tap), then asks our API for the address.
// onFound({ address, area, location, accuracy }); address is '' when only the pin could be found.
// If location is blocked for the app, the browser won't ask again by itself, so we show a way back:
// Chrome's own <geolocation> button where it exists (it can ask again), otherwise the steps.
export default function UseLocationButton({ onFound }) {
  const [supported, setSupported] = useState(false)
  const [step, setStep] = useState('idle')
  const [blocked, setBlocked] = useState(false)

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
  if (!supported) return null

  async function lookup(position) {
    setBlocked(false)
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

  async function locate() {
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
  return (
    <div className="mt-2">
      {blocked && !busy ? (
        <BlockedHelp onPosition={lookup} onRetry={locate} />
      ) : (
        <button type="button" onClick={locate} disabled={busy} aria-live="polite" className="btn-plain h-11 w-full text-[15px] disabled:opacity-100">
          {busy ? (
            <span className="h-4 w-4 animate-[spin_0.8s_linear_infinite] rounded-full motion-reduce:animate-none border-2 border-gold/25 border-t-gold" aria-hidden="true" />
          ) : (
            <Icon name="pin" className="h-4.5 w-4.5 text-gold" />
          )}
          {LABELS[step]}
        </button>
      )}
      <p className="mt-1.5 text-center text-xs text-faint">
        Address lookup by{' '}
        <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Geoapify</a>
      </p>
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
