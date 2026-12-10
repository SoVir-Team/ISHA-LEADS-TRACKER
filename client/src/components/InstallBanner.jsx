import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { canInstall, isIOS, isStandalone, onInstallChange, promptInstall } from '../lib/installPrompt'
import Icon from './Icon'

const IOS_TIP_KEY = 'isha_ios_tip_dismissed'

// Shown on the Home page until the app is installed.
export default function InstallBanner() {
  const [installable, setInstallable] = useState(canInstall())
  const [iosTip, setIosTip] = useState(() => isIOS() && !isStandalone() && !localStorage.getItem(IOS_TIP_KEY))

  useEffect(() => onInstallChange(() => setInstallable(canInstall())), [])

  if (isStandalone()) return null

  if (installable) {
    return (
      <div className="card mt-6 flex items-center gap-3 p-4">
        <img src="/pwa-192x192.png" alt="" className="h-12 w-12 rounded-xl ring-1 ring-black/5" />
        <div className="min-w-0 flex-1">
          <div className="font-bold">Install the app</div>
          <div className="text-sm text-slate-500">Open Leads by Isha from your home screen</div>
        </div>
        <button
          className="btn-primary px-4 py-2 text-sm"
          onClick={async () => {
            if (await promptInstall()) toast.success('App installed')
          }}
        >
          Install
        </button>
      </div>
    )
  }

  if (iosTip) {
    return (
      <div className="card relative mt-6 p-4 pr-10">
        <button
          onClick={() => { localStorage.setItem(IOS_TIP_KEY, '1'); setIosTip(false) }}
          className="absolute top-2 right-2 rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
          aria-label="Dismiss"
        >
          <Icon name="x" className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-3">
          <img src="/pwa-192x192.png" alt="" className="h-12 w-12 rounded-xl ring-1 ring-black/5" />
          <div className="text-sm">
            <div className="font-bold text-ink">Install on your iPhone</div>
            <div className="text-slate-500">
              In Safari, tap <span className="font-semibold text-ink">Share</span> (the square with an arrow), then{' '}
              <span className="font-semibold text-ink">Add to Home Screen</span>.
            </div>
          </div>
        </div>
      </div>
    )
  }

  return null
}
