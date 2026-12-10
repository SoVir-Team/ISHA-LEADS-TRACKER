import { useEffect, useState } from 'react'
import { isStandalone, onInstallChange } from '../lib/installPrompt'
import InstallGuide, { startInstall } from './InstallGuide'
import Icon from './Icon'

const HIDE_KEY = 'isha_install_hidden_until'
const HIDE_DAYS = 14

// "Install the app" row. Shown until the app is installed; "Not now" hides it for two weeks.
// tone="dark" is for the navy login screen.
export default function InstallBanner({ tone = 'light', className = '' }) {
  const [hidden, setHidden] = useState(() => isStandalone() || Number(localStorage.getItem(HIDE_KEY) || 0) > Date.now())
  const [guide, setGuide] = useState(false)
  const [busy, setBusy] = useState(false)
  const [, rerender] = useState(0)

  useEffect(() => onInstallChange(() => rerender((n) => n + 1)), [])

  if (hidden || isStandalone()) return null

  const dismiss = () => {
    localStorage.setItem(HIDE_KEY, String(Date.now() + HIDE_DAYS * 864e5))
    setHidden(true)
  }

  const dark = tone === 'dark'
  return (
    <>
      <div className={`flex items-center gap-3.5 rounded-[1.25rem] p-3.5 animate-rise ${dark ? 'bg-white/10 ring-1 ring-white/15 backdrop-blur-md' : 'card'} ${className}`}>
        <img src="/pwa-192x192.png" alt="" className="h-12 w-12 shrink-0 rounded-[0.8rem] shadow-sm ring-1 ring-black/5" />
        <div className="min-w-0 flex-1">
          <div className={`t-headline ${dark ? 'text-white' : ''}`}>Get the app</div>
          <div className={`t-caption ${dark ? 'text-white/65' : 'text-muted'}`}>Full-screen, from your home screen</div>
        </div>
        <button
          onClick={async () => {
            setBusy(true)
            const result = await startInstall(() => setGuide(true)).finally(() => setBusy(false))
            if (result === 'installed') setHidden(true)
          }}
          disabled={busy}
          className={`${dark ? 'btn-gold' : 'btn-primary'} h-10 min-h-0 px-4 text-sm`}
        >
          {busy ? 'Installing…' : 'Install'}
        </button>
        <button onClick={dismiss} className={`icon-btn -mr-1 h-8 w-8 ${dark ? 'text-white/60 hover:bg-white/10' : 'text-faint'}`} aria-label="Not now">
          <Icon name="x" className="h-4 w-4" strokeWidth={2.5} />
        </button>
      </div>
      <InstallGuide open={guide} onClose={() => setGuide(false)} />
    </>
  )
}
