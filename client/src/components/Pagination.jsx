export default function Pagination({ page, pages, total, onChange }) {
  if (pages <= 1) return total ? <p className="mt-4 text-center text-sm text-slate-500">{total} lead{total === 1 ? '' : 's'}</p> : null
  return (
    <div className="mt-5 flex items-center justify-between gap-3">
      <button className="btn-outline px-4 py-2" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
      <span className="text-center text-sm text-slate-600">
        Page {page} of {pages}
        <span className="block text-xs text-slate-400">{total} leads</span>
      </span>
      <button className="btn-outline px-4 py-2" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button>
    </div>
  )
}
