export default function Spinner({ full = false }) {
  const ring = <div className="h-7 w-7 animate-[spin_0.8s_linear_infinite] rounded-full border-[2.5px] border-accent/20 border-t-accent" role="status" aria-label="Loading" />
  if (!full) return <div className="flex justify-center py-12">{ring}</div>
  // App start: same look as the iOS launch screen, so opening feels seamless.
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-10 bg-[#f8f6ef]">
      <img src="/leads-logo.webp" alt="Leads by Isha" className="w-56 max-w-[60vw] animate-fade" />
      <div className="h-6 w-6 animate-[spin_0.8s_linear_infinite] rounded-full border-[2.5px] border-[#003080]/15 border-t-[#003080]" role="status" aria-label="Loading" />
    </div>
  )
}
