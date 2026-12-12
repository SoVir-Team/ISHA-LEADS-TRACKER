'use client'
import { TONES } from '@/lib/statuses'
export default function StatusBadge({ status, className = '' }) {
  const t = TONES[status] || { text: 'text-muted', bg: 'bg-surface-2', dot: 'bg-faint' }
  return (
    <span className={`inline-flex items-center gap-1.5 text-[0.8125rem] font-medium whitespace-nowrap ${t.text} ${className}`}>
      <span className={`h-[7px] w-[7px] rounded-full ${t.dot} ring-[3px] ring-current/15`} aria-hidden="true" />
      {status}
    </span>
  )
}
