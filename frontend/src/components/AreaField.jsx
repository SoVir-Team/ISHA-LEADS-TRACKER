'use client'
import { useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/api'
import { getCachedAreas, setCachedAreas } from '@/lib/areaCache'

// Simple ranking: names that start with the typed text first, then names that contain it.
function rank(areas, text) {
  const q = text.trim().toLowerCase()
  if (!q) return areas.slice(0, 8)
  const starts = areas.filter((a) => a.area.toLowerCase().startsWith(q))
  const has = areas.filter((a) => !a.area.toLowerCase().startsWith(q) && a.area.toLowerCase().includes(q))
  return [...starts, ...has].slice(0, 8)
}

/**
 * Area input with tappable suggestions from areas already used, so the same
 * place is always spelled the same way ("Manipal", not "manipal" / "Manipala").
 */
export default function AreaField({ id = 'area', value, onChange, onBlur, invalid, describedBy }) {
  const [areas, setAreas] = useState(getCachedAreas() || [])
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    api('/leads/areas')
      .then((d) => { const list = d.areas.filter((a) => a.area); setCachedAreas(list); setAreas(list) })
      .catch(() => {}) // suggestions are a nice-to-have; typing still works offline
  }, [])

  const matches = useMemo(() => rank(areas, value), [areas, value])
  const exact = areas.some((a) => a.area.toLowerCase() === value.trim().toLowerCase())
  const showNew = value.trim() && !exact
  const choose = (area) => { onChange(area); setFocused(false) }

  return (
    <div>
      <input
        id={id}
        className="input"
        autoComplete="off"
        autoCapitalize="words"
        enterKeyHint="next"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => { setTimeout(() => setFocused(false), 150); onBlur?.() }}
        placeholder="e.g. Manipal"
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
      />
      {(focused || !value) && (matches.length > 0 || showNew) && !(exact && matches.length === 1) && (
        <div className="no-scrollbar -mx-1 mt-2 flex gap-2 overflow-x-auto px-1 pb-0.5" role="listbox" aria-label="Areas">
          {matches.map((a) => (
            <button
              key={a.area}
              type="button"
              role="option"
              aria-selected={a.area.toLowerCase() === value.trim().toLowerCase()}
              className="chip shrink-0"
              aria-pressed={a.area.toLowerCase() === value.trim().toLowerCase()}
              onPointerDown={(e) => e.preventDefault()} // keep the keyboard open
              onClick={() => choose(a.area)}
            >
              {a.area} <span className="text-faint">{a.count}</span>
            </button>
          ))}
          {showNew && focused && (
            <span className="shrink-0 self-center px-1 t-caption text-faint">New area: “{value.trim()}”</span>
          )}
        </div>
      )}
    </div>
  )
}
