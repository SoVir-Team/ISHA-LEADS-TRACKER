'use client'
// Small loading ring for content inside a screen. App start uses LaunchScreen instead.
export default function Spinner() {
  return (
    <div className="flex justify-center py-12">
      <div className="h-7 w-7 animate-[spin_0.8s_linear_infinite] rounded-full border-[2px] border-gold/25 border-t-gold" role="status" aria-label="Loading" />
    </div>
  )
}
