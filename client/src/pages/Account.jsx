import { useState } from 'react'
import toast from 'react-hot-toast'
import { api, setToken } from '../api'
import { useAuth } from '../context/AuthContext'
import PageHeader from '../components/PageHeader'

const empty = { currentPassword: '', newPassword: '', confirm: '' }

export default function Account() {
  const { user, logout } = useAuth()
  const [form, setForm] = useState(empty)
  const [saving, setSaving] = useState(false)
  const set = (f) => (e) => setForm((s) => ({ ...s, [f]: e.target.value }))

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
      toast.success('Password changed')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="My Account" back="/" />

      <div className="card mb-5 flex items-center gap-4 p-5">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-navy text-xl font-bold text-gold">
          {user.name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <div className="truncate text-lg font-bold">{user.name}</div>
          <div className="truncate text-sm text-slate-500">{user.email}</div>
          <div className="mt-0.5 text-xs font-bold uppercase tracking-wider text-gold-dark">{user.role}</div>
        </div>
      </div>

      <form onSubmit={submit} className="card space-y-4 p-5 sm:p-6">
        <h2 className="text-lg font-bold text-navy-dark">Change password</h2>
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
        <p className="text-xs text-slate-500">Changing your password signs you out on your other phones and computers.</p>
        <button type="submit" className="btn-primary w-full" disabled={saving}>{saving ? 'Saving…' : 'Change password'}</button>
      </form>

      <button onClick={logout} className="btn-outline mt-5 w-full">Log out</button>
    </div>
  )
}
