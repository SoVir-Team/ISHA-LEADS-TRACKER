// The Leads by Isha marks: a serif "L" monogram inside a fine champagne ring, and the wordmark.

export function Monogram({ size = 44, className = '', tone = 'ink' }) {
  const ink = tone === 'ivory' ? '#faf7f0' : 'currentColor'
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} aria-hidden="true">
      <circle cx="24" cy="24" r="23" fill="none" stroke="#c9a96c" strokeWidth="1" />
      <circle cx="24" cy="24" r="20" fill="none" stroke="#c9a96c" strokeOpacity="0.35" strokeWidth="0.75" />
      <text
        x="24" y="31.5" textAnchor="middle" fill={ink}
        style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 400, fontVariationSettings: '"opsz" 48' }}
      >
        L
      </text>
    </svg>
  )
}

export function Wordmark({ className = '', tone = 'ink' }) {
  return (
    <span className={`inline-flex flex-col leading-none ${className}`}>
      <span className={`font-[family-name:var(--font-display)] text-[1.375rem] tracking-[-0.02em] ${tone === 'ivory' ? 'text-ivory' : 'text-fg'}`}>
        Leads
      </span>
      <span className="mt-1 text-[0.625rem] font-semibold uppercase tracking-[0.28em] text-[#b8955a]">by Isha</span>
    </span>
  )
}
