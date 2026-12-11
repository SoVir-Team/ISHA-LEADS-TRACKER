'use client'
import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import InstallBanner from '@/components/InstallBanner'
import { Monogram, Wordmark } from '@/components/Brand'
import Icon from '@/components/Icon'

// Midnight brand panel: a fine gold monogram, one serif line, nothing else.
function BrandPanel() {
  return (
    <div className="relative isolate flex flex-col justify-between overflow-hidden bg-navy px-6 pt-[calc(var(--safe-top)+2rem)] pb-10 text-ivory lg:min-h-dvh lg:px-14 lg:py-14">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(90%_60%_at_15%_0%,#1b2d4a_0%,transparent_70%)]" />
        <div className="absolute -right-24 -bottom-32 h-[26rem] w-[26rem] rounded-full border border-[#c9a96c]/15" />
        <div className="absolute -right-10 -bottom-20 h-[18rem] w-[18rem] rounded-full border border-[#c9a96c]/10" />
      </div>

      <div className="flex items-center gap-3 animate-fade">
        <Monogram size={44} tone="ivory" />
        <Wordmark tone="ivory" />
      </div>

      <div className="mt-12 max-w-md animate-rise lg:mt-0">
        <div className="mb-5 h-px w-12 bg-[#c9a96c]" />
        <h1 className="font-[family-name:var(--font-display)] text-[2.25rem] leading-[1.08] font-[350] tracking-[-0.02em] lg:text-[3.25rem]">
          Every site visit,<br />
          <em className="font-[300] text-champagne">beautifully kept.</em>
        </h1>
        <p className="mt-4 max-w-sm text-[0.9375rem] leading-relaxed text-ivory/60">
          Record owners, addresses, photos and follow-ups for the ISHA Home Automation team.
        </p>
      </div>

      <p className="mt-10 hidden text-xs tracking-[0.18em] text-ivory/35 uppercase lg:block">ISHA Home Automation</p>
    </div>
  )
}

export default function Login() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await login(email, password)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-dvh bg-bg lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <BrandPanel />

      <div className="relative -mt-6 rounded-t-[1.75rem] bg-bg px-5 pt-8 pb-[calc(var(--safe-bottom)+2rem)] sm:px-8 lg:mt-0 lg:flex lg:items-center lg:rounded-none lg:px-16">
        <div className="mx-auto w-full max-w-[24rem]">
          <div className="mb-8 animate-rise">
            <div className="t-overline text-gold-strong">Sign in</div>
            <h2 className="mt-2 t-display text-[2rem]">Welcome back</h2>
            <p className="mt-2 text-muted">Use the account your admin created for you.</p>
          </div>

          <form onSubmit={submit} className="space-y-5 animate-rise [animation-delay:60ms]">
            <div>
              <label htmlFor="email" className="label">Email</label>
              <input id="email" type="email" autoComplete="username" inputMode="email" autoCapitalize="none" required className="input"
                value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
            </div>
            <div>
              <label htmlFor="password" className="label">Password</label>
              <div className="relative">
                <input id="password" type={show ? 'text' : 'password'} autoComplete="current-password" required className="input pr-12"
                  value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" />
                <button type="button" onClick={() => setShow((s) => !s)} className="icon-btn absolute top-1/2 right-1.5 h-10 w-10 -translate-y-1/2 text-muted"
                  aria-label={show ? 'Hide password' : 'Show password'}>
                  <Icon name={show ? 'eyeOff' : 'eye'} className="h-5 w-5" />
                </button>
              </div>
            </div>
            {error && (
              <p className="flex items-start gap-2.5 rounded-xl bg-bad-soft px-4 py-3 text-sm font-medium text-bad" role="alert">
                <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0" weight="regular" /> {error}
              </p>
            )}
            <button type="submit" className="btn-primary w-full" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
              {!busy && <Icon name="chevronRight" className="h-4 w-4" weight="regular" />}
            </button>
          </form>

          <p className="mt-6 flex items-center justify-center gap-2 text-sm text-muted">
            <Icon name="shield" className="h-4 w-4 text-gold-strong" weight="regular" /> Accounts are created by your admin
          </p>

          <InstallBanner className="mt-8" />
        </div>
      </div>
    </div>
  )
}
