'use client'
import Sheet from './Sheet'

export default function ConfirmDialog({ open, title, message, confirmLabel = 'Delete', busy, onConfirm, onCancel }) {
  return (
    <Sheet
      open={open}
      onClose={busy ? () => {} : onCancel}
      title={title}
      description={message}
      size="sm"
      footer={
        <div className="grid gap-2.5">
          <button className="btn-danger w-full" onClick={onConfirm} disabled={busy}>{busy ? 'Deleting…' : confirmLabel}</button>
          <button className="btn-plain w-full" onClick={onCancel} disabled={busy}>Cancel</button>
        </div>
      }
    />
  )
}
