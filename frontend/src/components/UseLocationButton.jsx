'use client'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { api } from '@/lib/api'
import { getCurrentPosition, locationErrorMessage } from '@/lib/location'
import Icon from './Icon'

const LABELS = { idle: 'Use my current location', locating: 'Finding your location…', looking: 'Looking up the address…' }

// Reads the phone's position (the permission prompt appears only on tap), then asks our API for the address.
// onFound({ address, area, location, accuracy }); address is '' when only the pin could be found.
export default function UseLocationButton({ onFound }) {
  const [supported, setSupported] = useState(false)
  const [step, setStep] = useState('idle')
  // Checked after mount: the page is pre-rendered without a browser.
  useEffect(() => setSupported('geolocation' in navigator), [])
  if (!supported) return null

  async function locate() {
    setStep('locating')
    let position
    try {
      position = await getCurrentPosition()
    } catch (err) {
      setStep('idle')
      toast.error(locationErrorMessage(err))
      return
    }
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

  const busy = step !== 'idle'
  return (
    <div className="mt-2">
      <button type="button" onClick={locate} disabled={busy} aria-live="polite" className="btn-plain h-11 w-full text-[15px] disabled:opacity-100">
        {busy ? (
          <span className="h-4 w-4 animate-[spin_0.8s_linear_infinite] rounded-full motion-reduce:animate-none border-2 border-gold/25 border-t-gold" aria-hidden="true" />
        ) : (
          <Icon name="pin" className="h-4.5 w-4.5 text-gold" />
        )}
        {LABELS[step]}
      </button>
      <p className="mt-1.5 text-center text-xs text-faint">
        Address lookup by{' '}
        <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Geoapify</a>
      </p>
    </div>
  )
}
