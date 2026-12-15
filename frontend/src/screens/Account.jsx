'use client'
import { syncPush } from '@/lib/push'
import { useState } from 'react'
import { Link } from '@/lib/router'
import toast from 'react-hot-toast'
import { api, haptic, initials, setToken } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { getInstallContext } from '@/lib/installPrompt'
import PageHeader from '@/components/PageHeader'
import Sheet from '@/components/Sheet'
import InstallGuide, { startInstall } from '@/components/InstallGuide'
import Icon from '@/components/Icon'
import WhatsAppSheet from '@/components/WhatsAppSheet'

const empty = { currentPassword: '', newPassword: '', confirm: '' }

function Item({ icon, label, detail, onClick, to, danger }) {
  const cls = `row-hover flex w-full items-center gap-4 px-4 py-3.5 text-left active:bg-surface-2 sm:px-5 ${danger ? 'text-bad' : ''}`
  const inner = (
    <>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ring-1 ${danger ? 'text-bad ring-bad/25' : 'text-gold-strong ring-[#c9a96c]/35'}`}>
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{label}</span>
        {detail && <span className="block truncate t-caption text-muted">{detail}</span>}
      </span>
      {!danger && <Icon name="chevronRight" className="h-4 w-4 shrink-0 text-faint" />}
    </>
  )
  return to ? <Link to={to} className={cls}>{inner}</Link> : <button type="button" onClick={onClick} className={cls}>{inner}</button>
}

export default function Account() {
  const { user, logout } = useAuth()
  const [form, setForm] = useState(empty)
  const [saving, setSaving] = useState(false)
  const [pwSheet, setPwSheet] = useState(false)
  const [guide, setGuide] = useState(false)
  const [messages, setMessages] = useState(false)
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
      syncPush() // the change signed all phones out of notifications; sign this one up again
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

      <div className="relative isolate overflow-hidden rounded-[1.375rem] bg-navy p-6 text-ivory ring-1 ring-[#c9a96c]/15 shadow-[0_24px_48px_-24px_rgba(15,27,45,0.9)] animate-rise">
        <div aria-hidden="true" className="absolute -top-20 -right-16 -z-10 h-56 w-56 rounded-full border border-[#c9a96c]/20" />
        <div className="flex items-center gap-4">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full font-[family-name:var(--font-display)] text-2xl text-champagne ring-1 ring-[#c9a96c]/60">
            {initials(user.name)}
          </span>
          <div className="min-w-0">
            <div className="truncate font-[family-name:var(--font-display)] text-[1.5rem] leading-tight tracking-[-0.015em]">{user.name}</div>
            <div className="truncate text-sm text-ivory/60">{user.email}</div>
            <span className="mt-2 inline-block t-overline text-champagne">{user.role}</span>
          </div>
        </div>
      </div>

      <h2 className="mt-9 mb-3 px-1 t-overline text-muted">Security</h2>
      <div className="group-list">
        <Item icon="key" label="Change password" detail="Signs you out on your other devices" onClick={() => setPwSheet(true)} />
      </div>

      <h2 className="mt-9 mb-3 px-1 t-overline text-muted">Leads</h2>
      <div className="group-list">
        <Item icon="bell" label="Reminders" detail="Notes your phone will remind you about" to="/reminders" />
        <Item icon="whatsapp" label="WhatsApp messages" detail="Saved messages you send to clients" onClick={() => setMessages(true)} />
        <Item icon="stack" label="All leads" detail={user.role === 'admin' || user.canViewAll ? 'Everything the team has collected' : 'Needs permission from the admin'} to="/leads/all" />
      </div>

      {user.role === 'admin' && (
        <>
          <h2 className="mt-9 mb-3 px-1 t-overline text-muted">Admin</h2>
          <div className="group-list">
            <Item icon="users" label="Team" detail="Add staff, reset passwords, deactivate" to="/admin/staff" />
            <Item icon="trash" label="Bin" detail="Restore deleted leads (kept 30 days)" to="/admin/bin" />
            <Item icon="download" label="Export history" detail="Who downloaded lead details" to="/admin/exports" />
          </div>
        </>
      )}

      <h2 className="mt-9 mb-3 px-1 t-overline text-muted">App</h2>
      <div className="group-list">
        {installed ? (
          <div className="flex items-center gap-4 px-4 py-3.5 sm:px-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-full text-ok ring-1 ring-ok/30"><Icon name="checkCircle" className="h-5 w-5" /></span>
            <span className="font-medium">App installed</span>
          </div>
        ) : (
          <Item icon="install" label="Install the app" detail="Open from your home screen, full-screen" onClick={() => startInstall(() => setGuide(true))} />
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
            <input id="current" type="password" required autoComplete="current-password" className="input" data-autofocus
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
      <WhatsAppSheet open={messages} onClose={() => setMessages(false)} />
    </div>
  )
}
