const STATUS_TONE = {
  Interested: { text: 'text-ok', bg: 'bg-ok-soft', dot: 'bg-ok' },
  'Not Interested': { text: 'text-bad', bg: 'bg-bad-soft', dot: 'bg-bad' },
  'Follow-up': { text: 'text-warn', bg: 'bg-warn-soft', dot: 'bg-warn' },
}

export default function StatusBadge({ status, className = '' }) {
  const t = STATUS_TONE[status] || { text: 'text-muted', bg: 'bg-surface-2', dot: 'bg-faint' }
  return (
    <span className={`inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold whitespace-nowrap ${t.bg} ${t.text} ${className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${t.dot}`} aria-hidden="true" />
      {status}
    </span>
  )
}
