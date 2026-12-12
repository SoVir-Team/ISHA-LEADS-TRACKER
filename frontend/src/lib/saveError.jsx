'use client'
import toast from 'react-hot-toast'
import Icon from '@/components/Icon'
import { leadHref } from './router'

// Shows why a lead couldn't be saved. A duplicate phone number gets an "Open lead" button.
export function showSaveError(err, navigate) {
  if (!err.existingId) return toast.error(err.message)
  toast(
    (t) => (
      <span className="flex items-center gap-3">
        <span>{err.message}</span>
        <button type="button" className="-my-1 -mr-2 shrink-0 rounded-full bg-fg px-3.5 py-1.5 font-medium text-bg active:scale-95"
          onClick={() => { toast.dismiss(t.id); navigate(leadHref(err.existingId)) }}>
          Open lead
        </button>
      </span>
    ),
    { id: 'duplicate-lead', duration: 10000, icon: <Icon name="info" className="h-5 w-5 text-bad" /> }
  )
}
