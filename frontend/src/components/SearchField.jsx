'use client'
import Icon from './Icon'

export default function SearchField({ value, onChange, placeholder = 'Search name, phone or address', label }) {
  return (
    <div className="relative">
      <Icon name="search" className="pointer-events-none absolute top-1/2 left-4 h-[1.125rem] w-[1.125rem] -translate-y-1/2 text-muted" />
      <input
        type="search"
        enterKeyHint="search"
        className="input h-12 rounded-full py-0 pr-11 pl-11"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label || placeholder}
      />
      {value && (
        <button type="button" onClick={() => onChange('')} className="icon-btn absolute top-1/2 right-1.5 h-9 w-9 -translate-y-1/2 text-faint" aria-label="Clear search">
          <Icon name="x" className="h-4 w-4" weight="bold" />
        </button>
      )}
    </div>
  )
}
