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
                <button onClick={() => toggleActive(u)}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-bold ${u.isActive ? 'text-rose-700 hover:bg-rose-50' : 'text-emerald-700 hover:bg-emerald-50'}`}>
                  {u.isActive ? 'Deactivate' : 'Activate'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
