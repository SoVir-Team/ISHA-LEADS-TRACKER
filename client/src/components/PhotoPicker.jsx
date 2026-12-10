import { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { photoUrl } from '../api'
import { uploadPhoto } from '../lib/uploadPhoto'
import Icon from './Icon'

export const MAX_PHOTOS = 3

// Lets staff take/choose up to 3 photos. Each photo is compressed and uploaded right away,
// so pressing Submit later is quick. `photos` is the list of uploaded {url, publicId}.
export default function PhotoPicker({ photos, onChange, onBusyChange }) {
  const inputRef = useRef(null)
  const [pending, setPending] = useState([]) // [{key, preview}]

  const slotsLeft = MAX_PHOTOS - photos.length - pending.length

  async function handleFiles(fileList) {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/'))
    if (!files.length) return
    if (files.length > slotsLeft) toast.error(`You can add ${MAX_PHOTOS} photos at most`)
    const chosen = files.slice(0, Math.max(0, slotsLeft))
    const jobs = chosen.map((file) => ({ key: crypto.randomUUID(), preview: URL.createObjectURL(file), file }))
    if (!jobs.length) return

    setPending((p) => [...p, ...jobs])
    onBusyChange?.(true)

    await Promise.all(
      jobs.map(async (job) => {
        try {
          const uploaded = await uploadPhoto(job.file)
          onChange((prev) => [...prev, uploaded])
        } catch (err) {
          toast.error(err.message)
        } finally {
          URL.revokeObjectURL(job.preview)
          setPending((p) => {
            const next = p.filter((x) => x.key !== job.key)
            if (!next.length) onBusyChange?.(false)
            return next
          })
        }
      })
    )
  }

  const remove = (publicId) => onChange((prev) => prev.filter((p) => p.publicId !== publicId))

  return (
    <div>
      <div className="grid grid-cols-3 gap-3">
        {photos.map((p) => (
          <div key={p.publicId} className="relative aspect-square overflow-hidden rounded-xl bg-mist">
            <img src={photoUrl(p.url, 300)} alt="Lead photo" className="h-full w-full object-cover" />
            <button type="button" onClick={() => remove(p.publicId)}
              className="absolute top-1 right-1 rounded-full bg-black/60 p-1.5 text-white" aria-label="Remove photo">
              <Icon name="x" className="h-4 w-4" />
            </button>
          </div>
        ))}
        {pending.map((p) => (
          <div key={p.key} className="relative aspect-square overflow-hidden rounded-xl bg-mist">
            <img src={p.preview} alt="" className="h-full w-full object-cover opacity-50" />
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-xs font-bold text-navy">
              <div className="h-6 w-6 animate-spin rounded-full border-[3px] border-navy/25 border-t-navy" />
              Uploading
            </div>
          </div>
        ))}
        {slotsLeft > 0 && (
          <button type="button" onClick={() => inputRef.current?.click()}
            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-navy/30 bg-white text-navy hover:bg-mist">
            <Icon name="camera" className="h-7 w-7" />
            <span className="text-xs font-bold">Add photo</span>
          </button>
        )}
      </div>
      <p className="mt-2 text-xs text-slate-500">Optional · up to {MAX_PHOTOS} photos · take a picture or pick from gallery</p>
      <input ref={inputRef} type="file" accept="image/*" multiple hidden
        onChange={(e) => { handleFiles(e.target.files); e.target.value = '' }} />
    </div>
  )
}
