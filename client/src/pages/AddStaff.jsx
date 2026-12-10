import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { api, formatDate } from '../api'
import PageHeader from '../components/PageHeader'
import Spinner from '../components/Spinner'

const empty = { name: '', email: '', password: '' }

export default function AddStaff() {
  const [form, setForm] = useState(empty)
  const [saving, setSaving] = useState(false)
  const [users, setUsers] = useState(null)
  const [resetFor, setResetFor] = useState(null) // staff member whose password is being reset
  const [newPassword, setNewPassword] = useState('')
  const [resetting, setResetting] = useState(false)

  const load = () => api('/users').then((d) => setUsers(d.users)).catch((e) => toast.error(e.message))
  useEffect(() => { load() }, [])

  const set = (f) => (e) => setForm((s) => ({ ...s, [f]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    if (form.password.length < 6) return toast.error('Password must be at least 6 characters')
    setSaving(true)
    try {
      const d = await api('/users', { method: 'POST', body: form })
      toast.success(`${d.user.name} added. Share the email and password with them.`)
      setForm(empty)
      load()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function toggleActive(u) {
    try {
      await api(`/users/${u.id}`, { method: 'PATCH', body: { isActive: !u.isActive } })
      toast.success(u.isActive ? `${u.name} can no longer log in` : `${u.name} can log in again`)
      load()
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function resetPassword(e) {
    e.preventDefault()
    if (newPassword.length < 6) return toast.error('Password must be at least 6 characters')
    setResetting(true)
    try {
      await api(`/users/${resetFor.id}`, { method: 'PATCH', body: { password: newPassword } })
      toast.success(`New password set for ${resetFor.name}. Share it with them.`)
      setResetFor(null)
      setNewPassword('')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setResetting(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Add Staff" subtitle="Create a login for a team member" back="/" />

      <form onSubmit={submit} className="card space-y-4 p-5 sm:p-6">
        <div>
          <label htmlFor="name" className="label">Staff name *</label>
          <input id="name" required className="input" autoComplete="off" value={form.name} onChange={set('name')} placeholder="Full name" />
        </div>
        <div>
          <label htmlFor="email" className="label">Staff email *</label>
          <input id="email" type="email" inputMode="email" required className="input" autoComplete="off" value={form.email} onChange={set('email')} placeholder="name@company.com" />
        </div>
        <div>
          <label htmlFor="password" className="label">Password *</label>
          <input id="password" type="text" required minLength={6} className="input" autoComplete="new-password" value={form.password} onChange={set('password')} placeholder="At least 6 characters" />
          <p className="mt-1 text-xs text-slate-500">Visible so you can share it with the staff member.</p>
        </div>
        <button type="submit" className="btn-primary w-full" disabled={saving}>{saving ? 'Adding…' : 'Add staff'}</button>
      </form>

      <h2 className="mt-8 mb-3 text-lg font-bold text-navy-dark">Team</h2>
      {!users ? (
        <Spinner />
      ) : (
        <ul className="card divide-y divide-slate-100">
          {users.map((u) => (
            <li key={u.id} className="flex items-center gap-3 p-4">
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-bold ${u.isActive ? 'bg-mist text-navy' : 'bg-slate-100 text-slate-400'}`}>
                {u.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className={`truncate font-semibold ${u.isActive ? '' : 'text-slate-400 line-through'}`}>{u.name}</span>
                  {u.role === 'admin' && <span className="rounded bg-gold px-1.5 py-0.5 text-[10px] font-bold uppercase text-navy-dark">Admin</span>}
                </div>
                <div className="truncate text-sm text-slate-500">{u.email} · since {formatDate(u.createdAt)}</div>
              </div>
              {u.role !== 'admin' && (
                <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center">
                  <button onClick={() => { setResetFor(u); setNewPassword('') }}
                    className="rounded-lg px-3 py-1.5 text-sm font-bold text-navy hover:bg-mist">
                    Reset password
                  </button>
                  <button onClick={() => toggleActive(u)}
                    className={`rounded-lg px-3 py-1.5 text-sm font-bold ${u.isActive ? 'text-rose-700 hover:bg-rose-50' : 'text-emerald-700 hover:bg-emerald-50'}`}>
                    {u.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {resetFor && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={() => setResetFor(null)}>
          <form onSubmit={resetPassword} className="card w-full max-w-sm space-y-4 p-5" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div>
              <h2 className="text-lg font-bold">Reset password</h2>
              <p className="mt-1 text-sm text-slate-600">Set a new password for <b>{resetFor.name}</b>. They will be signed out of other devices.</p>
            </div>
            <div>
              <label htmlFor="resetPw" className="label">New password</label>
              <input id="resetPw" type="text" autoFocus required minLength={6} autoComplete="new-password" className="input"
                value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="At least 6 characters" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" className="btn-outline" onClick={() => setResetFor(null)} disabled={resetting}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={resetting}>{resetting ? 'Saving…' : 'Set password'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
