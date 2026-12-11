'use client'
const STATUS_TONE = {
  Interested: { text: 'text-ok', bg: 'bg-ok-soft', dot: 'bg-ok' },
  'Not Interested': { text: 'text-bad', bg: 'bg-bad-soft', dot: 'bg-bad' },
  'Follow-up': { text: 'text-warn', bg: 'bg-warn-soft', dot: 'bg-warn' },
}

export default function StatusBadge({ status, className = '' }) {
  const t = STATUS_TONE[status] || { text: 'text-muted', bg: 'bg-surface-2', dot: 'bg-faint' }
  return (
    <span className={`inline-flex items-center gap-1.5 text-[0.8125rem] font-medium whitespace-nowrap ${t.text} ${className}`}>
      <span className={`h-[7px] w-[7px] rounded-full ${t.dot} ring-[3px] ring-current/15`} aria-hidden="true" />
      {status}
    </span>
  )
}
