export default function Spinner({ full = false, className = '' }) {
  const ring = <div className={`h-8 w-8 animate-spin rounded-full border-4 border-navy/20 border-t-navy ${className}`} role="status" aria-label="Loading" />
  if (!full) return <div className="flex justify-center py-10">{ring}</div>
  // Full-screen loading (app start): show the app logo, like a splash screen.
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-[#f8f6ef]">
      <img src="/leads-logo.webp" alt="Leads by Isha" className="w-56 max-w-[70vw]" />
      {ring}
    </div>
  )
}
