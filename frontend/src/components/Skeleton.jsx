'use client'
// Shimmering placeholders shown while content loads (feels faster than a spinner).
export function LeadListSkeleton({ rows = 6 }) {
  return (
    <div className="group-list" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3.5 px-4 py-3.5">
          <div className="skeleton h-12 w-12 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-4 w-2/5" />
            <div className="skeleton h-3 w-3/4" />
          </div>
          <div className="skeleton h-4 w-16 rounded-full" />
        </div>
      ))}
    </div>
  )
}

export function Block({ className = '' }) {
  return <div className={`skeleton ${className}`} />
}
