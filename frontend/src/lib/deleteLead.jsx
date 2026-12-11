'use client'
import Icon from '@/components/Icon'
import toast from 'react-hot-toast'
import { api, haptic } from './api'

/**
 * Moves a lead to the Bin and shows "Lead deleted · Undo" for a few seconds.
 * onRestored runs after a successful Undo (e.g. reload the list or reopen the lead).
 * Throws if the delete itself fails, so the caller can keep its dialog open.
 */
export async function deleteLead(lead, { onRestored } = {}) {
  await api(`/leads/${lead._id}`, { method: 'DELETE' })
  haptic(20)
  toast(
    (t) => (
      <span className="flex items-center gap-3">
        <span>Lead deleted</span>
        <button
          type="button"
          className="-my-1 -mr-2 rounded-full bg-fg px-3.5 py-1.5 font-medium text-bg active:scale-95"
          onClick={async () => {
            toast.dismiss(t.id)
            try {
              await api(`/leads/${lead._id}/restore`, { method: 'POST' })
              haptic(10)
              toast.success(`${lead.ownerName} is back`)
              onRestored?.()
            } catch (err) {
              toast.error(err.message)
            }
          }}
        >
          Undo
        </button>
      </span>
    ),
    { id: `deleted-${lead._id}`, duration: 8000, icon: <Icon name="trash" className="h-5 w-5 text-muted" /> }
  )
}
