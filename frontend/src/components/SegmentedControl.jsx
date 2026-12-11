'use client'
// iOS-style segmented control. Works as a radio group (keyboard + screen readers).
export default function SegmentedControl({ name, options, value, onChange, invalid, tones = {} }) {
  const index = options.indexOf(value)
  return (
    <div
      role="radiogroup"
      aria-invalid={invalid || undefined}
      className={`relative grid rounded-full bg-surface-2 p-1 ${invalid ? 'ring-2 ring-bad' : 'ring-1 ring-line'}`}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {index >= 0 && (
        <span
          aria-hidden="true"
          className="absolute top-1 bottom-1 left-1 rounded-full bg-surface shadow-[var(--shadow-md)] ring-1 ring-line transition-transform duration-300 ease-[var(--ease-out)]"
          style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
        />
      )}
      {options.map((opt) => {
        const active = opt === value
        return (
          <label
            key={opt}
            className={`pressable relative z-10 flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2 text-center text-sm font-medium ${
              active ? tones[opt] || 'text-fg' : 'text-muted'
            }`}
          >
            <input type="radio" name={name} value={opt} checked={active} onChange={() => onChange(opt)} className="sr-only" />
            {opt}
          </label>
        )
      })}
    </div>
  )
}
