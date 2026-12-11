import { Monogram, Wordmark } from './Brand'

// App start: quiet ivory screen with the monogram, matching the installed app's splash.
export default function LaunchScreen() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-bg text-fg" role="status" aria-label="Loading">
      <Monogram size={64} className="animate-fade" />
      <Wordmark className="animate-fade items-center" />
      <div className="mt-6 h-px w-24 overflow-hidden bg-line">
        <div className="h-full w-1/3 animate-[launch_1.2s_var(--ease-out)_infinite] bg-gold" />
      </div>
    </div>
  )
}
