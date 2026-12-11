'use client'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icon'

// Apple's momentum projection: where a flick would come to rest.
const project = (v, d = 0.998) => ((v / 1000) * d) / (1 - d)
// Soft resistance when pulled past the top edge.
const rubberband = (x, dim, c = 0.55) => (x * dim * c) / (dim + c * Math.abs(x))

const isDesktop = () => window.matchMedia('(min-width: 640px)').matches

// Page scroll stays locked while any sheet is open (two can overlap: one closing, one opening).
let openSheets = 0
const lockScroll = () => { if (openSheets++ === 0) document.body.style.overflow = 'hidden' }
const unlockScroll = () => { if (--openSheets === 0) document.body.style.overflow = '' }

/**
 * Bottom sheet on phones, centred dialog on larger screens.
 * Drag the grabber/header down to dismiss: it follows the finger 1:1 and a flick throws it away.
 */
export default function Sheet({ open, onClose, title, description, children, footer, size = 'md' }) {
  const [render, setRender] = useState(open)
  const [shown, setShown] = useState(false)
  const panel = useRef(null)
  const drag = useRef(null)
  const lastFocus = useRef(null)
  // Parents usually pass a new inline onClose on every render. Reading it through a ref keeps the
  // effects below from re-running on each keystroke (that re-run used to steal focus from inputs).
  const onCloseRef = useRef(onClose)
  useEffect(() => { onCloseRef.current = onClose })
  const close = () => onCloseRef.current?.()

  // Enter / exit
  useEffect(() => {
    if (open) {
      lastFocus.current = document.activeElement
      setRender(true)
      const id = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)))
      return () => cancelAnimationFrame(id)
    }
    if (render) {
      setShown(false)
      const t = setTimeout(() => setRender(false), 320)
      return () => clearTimeout(t)
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  // Lock page scroll, close on Escape, keep focus inside, restore focus afterwards.
  // Runs once per opening: it depends only on `render`, never on props that change while typing.
  useEffect(() => {
    if (!render) return
    const el = panel.current
    lockScroll()
    const onKey = (e) => {
      if (e.key === 'Escape') onCloseRef.current?.()
      if (e.key === 'Tab' && panel.current) {
        const items = panel.current.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])')
        if (!items.length) return
        const first = items[0], last = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    const t = setTimeout(() => {
      if (panel.current && !panel.current.contains(document.activeElement)) {
        const field = panel.current.querySelector('[data-autofocus]')
        if (field) field.focus()
        else panel.current.focus()
      }
    }, 60)
    return () => {
      unlockScroll()
      document.removeEventListener('keydown', onKey)
      clearTimeout(t)
      // Give focus back to whatever opened the sheet, now that it has closed, unless another
      // sheet has opened meanwhile (e.g. Manage -> Reset password) and owns the focus now.
      const back = lastFocus.current
      const otherDialog = [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].some((d) => d !== el)
      if (!otherDialog && back && document.contains(back)) back.focus?.({ preventScroll: true })
    }
  }, [render])

  // ── Drag to dismiss (phones) ──
  function onPointerDown(e) {
    if (isDesktop() || e.button !== 0 || e.target.closest('button,a,input,textarea,select')) return
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* synthetic events */ }
    drag.current = { startY: e.clientY, y: 0, history: [{ y: 0, t: performance.now() }] }
    panel.current.style.transition = 'none'
  }
  function onPointerMove(e) {
    const d = drag.current
    if (!d) return
    const raw = e.clientY - d.startY
    d.y = raw < 0 ? rubberband(raw, panel.current.offsetHeight) : raw
    d.history.push({ y: d.y, t: performance.now() })
    if (d.history.length > 6) d.history.shift()
    panel.current.style.transform = `translateY(${d.y}px)`
  }
  function onPointerUp() {
    const d = drag.current
    if (!d) return
    drag.current = null
    const h = d.history, a = h[0], b = h[h.length - 1]
    const velocity = b.t > a.t ? ((b.y - a.y) / (b.t - a.t)) * 1000 : 0 // px/s
    const height = panel.current.offsetHeight
    const el = panel.current
    if (d.y + project(velocity) > height * 0.5) {
      // Continue at the finger's speed: shorter animation for faster flicks
      const remaining = height - d.y
      const ms = Math.max(140, Math.min(320, (remaining / Math.max(velocity, 600)) * 1000))
      el.style.transition = `transform ${ms}ms cubic-bezier(0.2, 0.7, 0.3, 1)`
      el.style.transform = `translateY(${height + 40}px)`
      setTimeout(close, ms)
    } else {
      el.style.transition = 'transform 420ms var(--ease-out)'
      el.style.transform = ''
      setTimeout(() => { if (el) el.style.transition = '' }, 420)
    }
  }

  if (!render) return null

  const width = { sm: 'sm:max-w-sm', md: 'sm:max-w-md', lg: 'sm:max-w-lg' }[size]

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6" role="presentation">
      <div
        className={`absolute inset-0 bg-[#0b1220]/45 backdrop-blur-[2px] transition-opacity duration-300 ${shown ? 'opacity-100' : 'opacity-0'}`}
        onClick={close}
        aria-hidden="true"
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`relative flex max-h-[92dvh] w-full flex-col rounded-t-[1.75rem] bg-surface shadow-[var(--shadow-lg)] ring-1 ring-line outline-none sm:rounded-[1.5rem] ${width}
          transition-[transform,opacity] duration-[380ms] ease-[var(--ease-out)]
          ${shown ? 'translate-y-0 sm:scale-100 sm:opacity-100' : 'translate-y-full sm:translate-y-0 sm:scale-95 sm:opacity-0'}`}
      >
        <div
          className="shrink-0 cursor-grab touch-none px-5 pt-2.5 select-none sm:cursor-auto sm:pt-5"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-faint/50 sm:hidden" />
          {(title || description) && (
            <div className="flex items-start gap-3 pb-1">
              <div className="min-w-0 flex-1">
                {title && <h2 className="t-title">{title}</h2>}
                {description && <p className="mt-1 text-[0.9375rem] text-muted">{description}</p>}
              </div>
              <button onClick={close} className="icon-btn -mt-1 -mr-2 h-9 w-9 bg-surface-2 text-muted" aria-label="Close">
                <Icon name="x" className="h-4 w-4" weight="bold" />
              </button>
            </div>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-3 pb-5">{children}</div>
        {footer && <div className="shrink-0 px-5 pt-2 pb-[max(1.25rem,var(--safe-bottom))] sm:pb-5">{footer}</div>}
        {!footer && <div className="shrink-0 pb-[var(--safe-bottom)] sm:pb-0" />}
      </div>
    </div>,
    document.body,
  )
}
