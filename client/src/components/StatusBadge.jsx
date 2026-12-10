const styles = {
  Interested: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  'Not Interested': 'bg-rose-50 text-rose-700 ring-rose-600/20',
  'Follow-up': 'bg-amber-50 text-amber-800 ring-amber-600/25',
}

export default function StatusBadge({ status }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ring-inset ${styles[status] || 'bg-slate-100 text-slate-700 ring-slate-300'}`}>
      {status}
    </span>
  )
}
