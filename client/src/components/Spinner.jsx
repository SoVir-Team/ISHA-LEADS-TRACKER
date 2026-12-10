export default function Spinner({ full = false, className = '' }) {
  const ring = <div className={`h-8 w-8 animate-spin rounded-full border-4 border-navy/20 border-t-navy ${className}`} role="status" aria-label="Loading" />
  if (!full) return <div className="flex justify-center py-10">{ring}</div>
  return <div className="flex min-h-dvh items-center justify-center">{ring}</div>
}
