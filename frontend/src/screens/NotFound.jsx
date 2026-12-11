'use client'
import { Monogram } from '@/components/Brand'
import { Link } from '@/lib/router'

export default function NotFound() {
  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center gap-4 px-6 text-center">
      <Monogram size={56} />
      <h1 className="t-display mt-2">Page not found</h1>
      <p className="max-w-xs text-muted">This page doesn&apos;t exist or has moved.</p>
      <Link to="/" className="btn-primary mt-4">Back to Home</Link>
    </div>
  )
}
