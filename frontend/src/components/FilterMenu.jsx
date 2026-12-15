'use client'
import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import Sheet from './Sheet'

// True from the width where the app uses a laptop layout (the same break the Sheet uses).
function useWide() {
  const [wide, setWide] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(min-width: 640px)')
    const update = () => setWide(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return wide
}

// One filter as a button that opens its choices only when asked: a small popover under the button
// on a laptop, a bottom sheet on a phone. The button shows what is chosen ("Status: Interested"),
// and turns dark while a choice is on, so a filter is never active out of sight.
// `children` is a function that gets { close }.
export default function FilterMenu({ label, value, title, children }) {
  const [open, setOpen] = useState(false)
  const wide = useWide()
  const box = useRef(null)
  const button = useRef(null)
  const close = (refocus = true) => {
    setOpen(false)
    if (refocus) button.current?.focus()
  }

  // The popover closes on a tap outside it or Escape. (The sheet handles both itself.)
  useEffect(() => {
    if (!open || !wide) return
    const outside = (e) => { if (!box.current?.contains(e.target)) setOpen(false) }
    const escape = (e) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus() } }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open, wide])

  return (
    <div ref={box} className="relative min-w-0">
      <button ref={button} type="button" className="chip max-w-full min-w-0" aria-pressed={Boolean(value)}
        aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="truncate">{value ? <>{label}: <span className="font-semibold">{value}</span></> : label}</span>
        <Icon name="chevronDown" className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && wide && (
        <div role="dialog" aria-label={title || label} className="card absolute top-full left-0 z-40 mt-2 max-h-96 w-72 max-w-[calc(100vw-2rem)] overflow-y-auto p-3 shadow-xl">
          {children({ close })}
        </div>
      )}
      {!wide && (
        <Sheet open={open} onClose={() => close(false)} title={title || label}>
          {children({ close })}
        </Sheet>
      )}
    </div>
  )
}

// A list of single choices for a FilterMenu. `options` are { value, label, count? }.
export function FilterOptions({ options, selected, onPick, find }) {
  const [text, setText] = useState('')
  const shown = text.trim() ? options.filter((o) => o.label.toLowerCase().includes(text.trim().toLowerCase())) : options
  return (
    <div>
      {find && options.length > 12 && (
        <input className="input mb-2" value={text} onChange={(e) => setText(e.target.value)} placeholder={find} aria-label={find} autoComplete="off" />
      )}
      <ul role="listbox" className="space-y-0.5">
        {shown.map((o) => {
          const on = selected(o)
          return (
            <li key={o.value} role="option" aria-selected={on}>
              <button type="button" onClick={() => onPick(o.value)}
                className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left text-[15px] ${on ? 'bg-surface-2 font-semibold' : 'hover:bg-surface-2/60'}`}>
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {o.count !== undefined && <span className="text-faint">{o.count}</span>}
                {on && <Icon name="check" className="h-4 w-4 shrink-0 text-gold-strong" />}
              </button>
            </li>
          )
        })}
        {shown.length === 0 && <li className="px-3 py-2 t-caption text-faint">Nothing matches</li>}
      </ul>
    </div>
  )
}
