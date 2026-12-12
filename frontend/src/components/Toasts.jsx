'use client'
import { useEffect, useRef } from 'react'
import toast, { Toaster, ToastBar } from 'react-hot-toast'

// The app's pop-up messages.
// - They sit just below the header bar, so its back and edit buttons stay tappable.
// - A tap closes one.
// - The library pauses every message while a mouse rests on one. On a phone a tap counts as
//   "resting there" until the next tap somewhere else, which froze messages on screen. So the
//   pause only happens with a real mouse: for touch we stop the mouse events before React sees them.
export default function Toasts() {
  const box = useRef(null)

  useEffect(() => {
    const el = box.current
    let touch = false
    const note = (e) => { touch = e.pointerType !== 'mouse' }
    const block = (e) => { if (touch) e.stopPropagation() }
    el.addEventListener('pointerover', note, true)
    el.addEventListener('mouseover', block, true)
    el.addEventListener('mouseout', block, true)
    return () => {
      el.removeEventListener('pointerover', note, true)
      el.removeEventListener('mouseover', block, true)
      el.removeEventListener('mouseout', block, true)
    }
  }, [])

  return (
    <div ref={box}>
      <Toaster
        position="top-center"
        // bottom: auto keeps the (invisible) toast layer from covering the page. Chrome's
        // <geolocation> button refuses taps while anything at all lies over it.
        containerStyle={{ top: 'calc(var(--safe-top) + 3.5rem)', bottom: 'auto' }}
        toastOptions={{
          duration: 3000,
          style: {
            background: 'var(--surface)',
            color: 'var(--fg)',
            borderRadius: '999px',
            padding: '10px 18px',
            fontWeight: 500,
            fontSize: '15px',
            letterSpacing: '-0.005em',
            boxShadow: 'var(--shadow-lg), inset 0 0 0 1px var(--line)',
          },
          success: { iconTheme: { primary: 'var(--ok)', secondary: 'var(--surface)' } },
          error: { iconTheme: { primary: 'var(--bad)', secondary: 'var(--surface)' } },
        }}
      >
        {(t) => (
          <div onClick={() => toast.dismiss(t.id)}>
            <ToastBar toast={t} />
          </div>
        )}
      </Toaster>
    </div>
  )
}
