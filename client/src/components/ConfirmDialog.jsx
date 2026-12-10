export default function ConfirmDialog({ open, title, message, confirmLabel = 'Delete', busy, onConfirm, onCancel }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={onCancel}>
      <div className="card w-full max-w-sm p-5" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold text-ink">{title}</h2>
        <p className="mt-1.5 text-slate-600">{message}</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button className="btn-outline" onClick={onCancel} disabled={busy}>Cancel</button>
          <button className="btn-danger" onClick={onConfirm} disabled={busy}>{busy ? 'Deleting…' : confirmLabel}</button>
        </div>
      </div>
    </div>
  )
}
