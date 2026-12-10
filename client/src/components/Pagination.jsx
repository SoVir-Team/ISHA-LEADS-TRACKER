import Icon from './Icon'

export default function Pagination({ page, pages, total, onChange, noun = 'lead' }) {
  const count = `${total} ${noun}${total === 1 ? '' : 's'}`
  if (pages <= 1) return total ? <p className="mt-5 text-center t-caption text-faint">{count}</p> : null
  return (
    <div className="mt-5 flex items-center justify-between gap-3">
      <button className="btn-plain h-11 min-h-0 px-4" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <Icon name="back" className="h-4 w-4" strokeWidth={2.5} /> Previous
      </button>
      <span className="text-center text-sm font-semibold">
        {page} <span className="text-faint">of</span> {pages}
        <span className="block t-caption font-normal text-faint">{count}</span>
      </span>
      <button className="btn-plain h-11 min-h-0 px-4" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next <Icon name="chevronRight" className="h-4 w-4" strokeWidth={2.5} />
      </button>
    </div>
  )
}
