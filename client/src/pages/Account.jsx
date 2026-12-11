import { useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { api, haptic, initials, setToken } from '../api'
import { useAuth } from '../context/AuthContext'
import { getInstallContext } from '../lib/installPrompt'
import PageHeader from '../components/PageHeader'
import Sheet from '../components/Sheet'
import InstallGuide, { startInstall } from '../components/InstallGuide'
import Icon from '../components/Icon'

const empty = { currentPassword: '', newPassword: '', confirm: '' }

function Item({ icon, tone = 'bg-accent-soft text-accent', label, detail, onClick, to, danger }) {
  const cls = `flex w-full items-center gap-3.5 px-4 py-3 text-left active:bg-surface-2 ${danger ? 'text-bad' : ''}`
  const inner = (
    <>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${danger ? 'bg-bad-soft text-bad' : tone}`}>
        <Icon name={icon} className="h-[1.125rem] w-[1.125rem]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{label}</span>
        {detail && <span className="block truncate t-caption text-muted">{detail}</span>}
      </span>
      {!danger && <Icon name="chevronRight" className="h-4 w-4 shrink-0 text-faint" strokeWidth={2.5} />}
    </>
  )
  return to ? <Link to={to} viewTransition className={cls}>{inner}</Link> : <button type="button" onClick={onClick} className={cls}>{inner}</button>
}

export default function Account() {
  const { user, logout } = useAuth()
  const [form, setForm] = useState(empty)
  const [saving, setSaving] = useState(false)
  const [pwSheet, setPwSheet] = useState(false)
  const [guide, setGuide] = useState(false)
  const set = (f) => (e) => setForm((s) => ({ ...s, [f]: e.target.value }))
  const installed = getInstallContext().kind === 'installed'

  async function submit(e) {
    e.preventDefault()
    if (form.newPassword.length < 6) return toast.error('New password must be at least 6 characters')
    if (form.newPassword !== form.confirm) return toast.error('The new passwords do not match')
    setSaving(true)
    try {
      const d = await api('/auth/change-password', {
        method: 'POST',
        body: { currentPassword: form.currentPassword, newPassword: form.newPassword },
      })
      setToken(d.token) // stay logged in on this phone
      setForm(empty)
      setPwSheet(false)
      haptic(25)
      toast.success('Password changed')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Account" back="/" />

      <div className="card relative overflow-hidden p-5 animate-rise">
        <div aria-hidden="true" className="absolute -top-16 -right-16 h-44 w-44 rounded-full bg-gold-soft blur-2xl" />
        <div className="relative flex items-center gap-4">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-navy font-[family-name:var(--font-display)] text-xl font-extrabold text-gold shadow-[0_10px_24px_-10px_rgba(0,48,128,0.8)]">
            {initials(user.name)}
          </span>
          <div className="min-w-0">
            <div className="truncate t-title">{user.name}</div>
            <div className="truncate text-sm text-muted">{user.email}</div>
            <span className="mt-1.5 inline-block rounded-md bg-gold-soft px-2 py-0.5 t-overline text-gold-strong">{user.role}</span>
          </div>
        </div>
      </div>

      <h2 className="mt-7 mb-2.5 px-1 t-overline text-faint">Security</h2>
      <div className="group-list">
        <Item icon="key" label="Change password" detail="Signs you out on your other devices" onClick={() => setPwSheet(true)} />
      </div>

      {user.role === 'admin' && (
        <>
          <h2 className="mt-7 mb-2.5 px-1 t-overline text-faint">Admin</h2>
          <div className="group-list">
            <Item icon="stack" label="All leads" detail="Everything the team has collected" to="/admin/leads" />
            <Item icon="users" label="Team" detail="Add staff, reset passwords, deactivate" to="/admin/staff" />
            <Item icon="trash" tone="bg-bad-soft text-bad" label="Bin" detail="Restore deleted leads (kept 30 days)" to="/admin/bin" />
          </div>
        </>
      )}

      <h2 className="mt-7 mb-2.5 px-1 t-overline text-faint">App</h2>
      <div className="group-list">
        {installed ? (
          <div className="flex items-center gap-3.5 px-4 py-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ok-soft text-ok"><Icon name="check" className="h-[1.125rem] w-[1.125rem]" /></span>
            <span className="font-semibold">App installed</span>
          </div>
        ) : (
          <Item icon="install" tone="bg-gold-soft text-gold-strong" label="Install the app" detail="Open from your home screen, full-screen" onClick={() => startInstall(() => setGuide(true))} />
        )}
        <Item icon="logout" label="Log out" danger onClick={logout} />
      </div>

      <p className="mt-8 text-center t-caption text-faint">Leads by Isha · ISHA Home Automation</p>

      <Sheet
        open={pwSheet}
        onClose={() => !saving && setPwSheet(false)}
        title="Change password"
        description="You'll stay signed in on this device."
      >
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label htmlFor="current" className="label">Current password</label>
            <input id="current" type="password" required autoComplete="current-password" className="input"
              value={form.currentPassword} onChange={set('currentPassword')} />
          </div>
          <div>
            <label htmlFor="new" className="label">New password</label>
            <input id="new" type="password" required minLength={6} autoComplete="new-password" className="input"
              value={form.newPassword} onChange={set('newPassword')} placeholder="At least 6 characters" />
          </div>
          <div>
            <label htmlFor="confirm" className="label">Confirm new password</label>
            <input id="confirm" type="password" required autoComplete="new-password" className="input"
              value={form.confirm} onChange={set('confirm')} />
          </div>
          <button type="submit" className="btn-primary w-full" disabled={saving}>{saving ? 'Saving…' : 'Change password'}</button>
        </form>
      </Sheet>

      <InstallGuide open={guide} onClose={() => setGuide(false)} />
    </div>
  )
}
