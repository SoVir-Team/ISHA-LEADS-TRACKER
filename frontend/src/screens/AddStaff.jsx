'use client'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { api, formatDate, haptic, initials } from '@/lib/api'
import PageHeader from '@/components/PageHeader'
import Sheet from '@/components/Sheet'
import { LeadListSkeleton } from '@/components/Skeleton'
import Icon from '@/components/Icon'

const empty = { name: '', email: '', password: '' }

export default function AddStaff() {
  const [form, setForm] = useState(empty)
  const [saving, setSaving] = useState(false)
  const [users, setUsers] = useState(null)
  const [manage, setManage] = useState(null) // staff member whose options sheet is open
  const [resetFor, setResetFor] = useState(null) // staff member whose password is being reset
  const [newPassword, setNewPassword] = useState('')
  const [resetting, setResetting] = useState(false)
  const [switching, setSwitching] = useState(null) // id whose "View all leads" switch is being saved

  const load = () => api('/users').then((d) => setUsers(d.users)).catch((e) => toast.error(e.message))
  useEffect(() => { load() }, [])

  const set = (f) => (e) => setForm((s) => ({ ...s, [f]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    if (form.password.length < 6) return toast.error('Password must be at least 6 characters')
    setSaving(true)
    try {
      const d = await api('/users', { method: 'POST', body: form })
      haptic(25)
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
      setManage(null)
      load()
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function toggleViewAll(u) {
    setSwitching(u.id)
    try {
      const d = await api(`/users/${u.id}`, { method: 'PATCH', body: { canViewAll: !u.canViewAll } })
      haptic(15)
      toast.success(d.user.canViewAll ? `${u.name} can now view all leads` : `${u.name} now sees only their own leads`)
      setUsers((list) => list.map((x) => (x.id === u.id ? d.user : x)))
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSwitching(null)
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

  const active = users?.filter((u) => u.isActive).length

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Team" subtitle={users ? `${active} active member${active === 1 ? '' : 's'}` : ' '} back="/" />

      <div className="lg:grid lg:grid-cols-[22rem_1fr] lg:items-start lg:gap-8">
        <section>
          <h2 className="mb-3 px-1 t-overline text-muted">Add a staff member</h2>
          <form onSubmit={submit} className="card space-y-4 p-4 sm:p-5">
            <div>
              <label htmlFor="name" className="label">Full name</label>
              <input id="name" required className="input" autoComplete="off" autoCapitalize="words" value={form.name} onChange={set('name')} placeholder="e.g. Ravi Shetty" />
            </div>
            <div>
              <label htmlFor="email" className="label">Email</label>
              <input id="email" type="email" inputMode="email" autoCapitalize="none" required className="input" autoComplete="off" value={form.email} onChange={set('email')} placeholder="name@company.com" />
            </div>
            <div>
              <label htmlFor="password" className="label">Password</label>
              <input id="password" type="text" required minLength={6} className="input" autoComplete="new-password" autoCapitalize="none" value={form.password} onChange={set('password')} placeholder="At least 6 characters" />
              <p className="mt-1.5 t-caption text-faint">Shown so you can share it with them. They can change it later.</p>
            </div>
            <button type="submit" className="btn-primary w-full" disabled={saving}>
              <Icon name="userPlus" className="h-5 w-5" /> {saving ? 'Adding…' : 'Add staff member'}
            </button>
          </form>
        </section>

        <section className="mt-8 min-w-0 lg:mt-0">
          <h2 className="mb-3 px-1 t-overline text-muted">Members</h2>
          {!users ? (
            <LeadListSkeleton rows={4} />
          ) : (
            <ul className="group-list">
              {users.map((u) => {
                const staff = u.role !== 'admin'
                return (
                  // Tapping the row opens its options; the switch sits above that button.
                  // On phones the switch drops to its own line, so names and emails aren't squeezed.
                  <li key={u.id} className="row-hover relative flex flex-wrap items-center gap-x-3.5 px-4 py-3.5 sm:flex-nowrap sm:px-5">
                    {staff && (
                      <button type="button" onClick={() => setManage(u)} aria-label={`Options for ${u.name}`} className="absolute inset-0 active:bg-fg/5" />
                    )}
                    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-[family-name:var(--font-display)] text-[0.9375rem] ${
                      u.role === 'admin' ? 'bg-navy text-champagne ring-1 ring-[#c9a96c]/50' : u.isActive ? 'bg-surface-2 text-fg ring-1 ring-line' : 'bg-surface-2 text-faint'
                    }`}>{initials(u.name)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className={`truncate t-headline ${u.isActive ? '' : 'text-faint line-through'}`}>{u.name}</span>
                        {u.role === 'admin' && <span className="rounded-md bg-gold-soft px-1.5 py-0.5 t-overline text-gold-strong">Admin</span>}
                        {!u.isActive && <span className="rounded-md bg-bad-soft px-1.5 py-0.5 t-overline text-bad">Off</span>}
                      </span>
                      <span className="block truncate text-sm text-muted">{u.email}</span>
                      <span className="block t-caption text-faint">Since {formatDate(u.createdAt)}</span>
                    </span>
                    {staff && (
                      <>
                        <span className="order-last mt-1 w-full pl-[3.625rem] sm:order-none sm:mt-0 sm:w-auto sm:pl-0">
                          <button type="button" role="switch" aria-checked={Boolean(u.canViewAll)} aria-label={`${u.name} can view all leads`}
                            onClick={() => toggleViewAll(u)} disabled={switching === u.id}
                            className="relative flex min-h-11 items-center gap-2.5 disabled:opacity-60">
                            <span className={`relative h-6 w-11 shrink-0 rounded-full ring-1 transition-colors duration-200 ${u.canViewAll ? 'bg-gold ring-gold' : 'bg-surface-2 ring-line'}`} aria-hidden="true">
                              <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 motion-reduce:transition-none ${u.canViewAll ? 'translate-x-5' : ''}`} />
                            </span>
                            <span className="text-sm whitespace-nowrap text-muted">View all leads</span>
                          </button>
                        </span>
                        <Icon name="moreV" className="h-5 w-5 shrink-0 text-faint" />
                      </>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Options for one staff member */}
      <Sheet open={Boolean(manage)} onClose={() => setManage(null)} title={manage?.name} description={manage?.email} size="sm">
        {manage && (
          <div className="group-list">
            <button onClick={() => { setResetFor(manage); setNewPassword(''); setManage(null) }}
              className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left font-medium active:bg-surface-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-full text-gold-strong ring-1 ring-[#c9a96c]/35"><Icon name="key" className="h-5 w-5" /></span>
              Reset password
            </button>
            <button onClick={() => toggleActive(manage)}
              className={`flex w-full items-center gap-3.5 px-4 py-3.5 text-left font-medium active:bg-surface-2 ${manage.isActive ? 'text-bad' : 'text-ok'}`}>
              <span className={`flex h-10 w-10 items-center justify-center rounded-full ring-1 ${manage.isActive ? 'ring-bad/25' : 'ring-ok/30'}`}>
                <Icon name={manage.isActive ? 'lock' : 'check'} className="h-5 w-5" />
              </span>
              {manage.isActive ? 'Deactivate (block login)' : 'Activate (allow login)'}
            </button>
          </div>
        )}
        <p className="mt-3 px-1 t-caption text-faint">Deactivating keeps all their leads. You can turn them back on any time.</p>
      </Sheet>

      {/* Reset password */}
      <Sheet
        open={Boolean(resetFor)}
        onClose={() => !resetting && setResetFor(null)}
        title="Reset password"
        description={resetFor ? `Set a new password for ${resetFor.name}. They'll be signed out of their other devices.` : ''}
        size="sm"
      >
        <form onSubmit={resetPassword} className="space-y-4">
          <div>
            <label htmlFor="resetPw" className="label">New password</label>
            <input id="resetPw" type="text" data-autofocus required minLength={6} autoComplete="new-password" autoCapitalize="none" className="input"
              value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="At least 6 characters" />
          </div>
          <button type="submit" className="btn-primary w-full" disabled={resetting}>{resetting ? 'Saving…' : 'Set password'}</button>
        </form>
      </Sheet>
    </div>
  )
}
