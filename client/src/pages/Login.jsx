import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import InstallBanner from '../components/InstallBanner'
import Icon from '../components/Icon'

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
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-navy-deep text-white">
      {/* Soft brand light: navy depth with a warm gold glow */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(120%_70%_at_50%_0%,#0b46b0_0%,#003080_38%,#001a4d_75%)]" />
        <div className="absolute -top-40 left-1/2 h-[28rem] w-[28rem] -translate-x-1/2 rounded-full bg-[#e6d3a3]/25 blur-[110px]" />
        <div className="absolute right-[-8rem] bottom-[-10rem] h-[26rem] w-[26rem] rounded-full bg-[#2f6bff]/25 blur-[120px]" />
        <div className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:22px_22px]" />
      </div>

      <div className="relative m-auto w-full max-w-[25rem] px-5 pt-[calc(var(--safe-top)+2.5rem)] pb-[calc(var(--safe-bottom)+2rem)]">
        <div className="mb-9 text-center animate-rise">
          <div className="mx-auto w-48 rounded-[2rem] bg-[#f8f6ef] px-6 py-5 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.6)] ring-1 ring-[#e6d3a3]/50">
            <img src="/leads-logo.webp" alt="Leads by Isha" className="w-full" />
          </div>
          <h1 className="mt-7 t-display text-white">Welcome back</h1>
          <p className="mt-1.5 text-white/65">Sign in to record and track your site visits</p>
        </div>

        <form onSubmit={submit} className="space-y-3.5 rounded-[1.75rem] bg-surface p-5 text-fg shadow-[0_30px_80px_-24px_rgba(0,0,0,0.7)] animate-rise [animation-delay:60ms] sm:p-6">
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
              <button type="button" onClick={() => setShow((s) => !s)} className="icon-btn absolute top-1/2 right-1.5 h-10 w-10 -translate-y-1/2 text-faint"
                aria-label={show ? 'Hide password' : 'Show password'}>
                <Icon name={show ? 'eyeOff' : 'eye'} className="h-[1.125rem] w-[1.125rem]" />
              </button>
            </div>
          </div>
          {error && (
            <p className="flex items-start gap-2 rounded-2xl bg-bad-soft px-3.5 py-3 text-sm font-semibold text-bad" role="alert">
              <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0" /> {error}
            </p>
          )}
          <button type="submit" className="btn-primary mt-1 w-full" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-sm text-white/55">
          <Icon name="shield" className="h-4 w-4" /> Accounts are created by your admin
        </p>

        <InstallBanner tone="dark" className="mt-7" />
      </div>
    </div>
  )
}
