'use client'
import { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { photoUrl } from '@/lib/api'
import { uploadPhoto } from '@/lib/uploadPhoto'
import Icon from './Icon'

export const MAX_PHOTOS = 3

// Up to 3 photos. Each is compressed and uploaded right away, so Save is quick.
// `photos` is the list of uploaded {url, publicId}. Photos whose publicId is in `lockedIds` can't be removed.
export default function PhotoPicker({ photos, onChange, onBusyChange, lockedIds = [] }) {
  const cameraRef = useRef(null)
  const galleryRef = useRef(null)
  const [pending, setPending] = useState([]) // [{key, preview}]

  const slotsLeft = MAX_PHOTOS - photos.length - pending.length

  async function handleFiles(fileList) {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name))
    if (!files.length) return
    if (files.length > slotsLeft) toast.error(`You can add ${MAX_PHOTOS} photos at most`)
    const jobs = files.slice(0, Math.max(0, slotsLeft)).map((file) => ({ key: crypto.randomUUID(), preview: URL.createObjectURL(file), file }))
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
      }),
    )
  }

  const remove = (publicId) => onChange((prev) => prev.filter((p) => p.publicId !== publicId))
  const tile = 'relative aspect-square overflow-hidden rounded-2xl'

  return (
    <div>
      <div className="grid grid-cols-3 gap-2.5">
        {photos.map((p, i) => (
          <div key={p.publicId} className={`${tile} bg-surface-2 ring-1 ring-line animate-rise`}>
            <img src={photoUrl(p.url, 400)} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
            {!lockedIds.includes(p.publicId) && (
              <button type="button" onClick={() => remove(p.publicId)}
                className="pressable absolute top-1.5 right-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md"
                aria-label={`Remove photo ${i + 1}`}>
                <Icon name="x" className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
        {pending.map((p) => (
          <div key={p.key} className={`${tile} bg-surface-2`}>
            <img src={p.preview} alt="" className="h-full w-full scale-105 object-cover opacity-60 blur-[2px]" />
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/20 text-xs font-semibold text-white">
              <div className="h-7 w-7 animate-[spin_0.8s_linear_infinite] rounded-full border-[2.5px] border-white/30 border-t-white" />
              Uploading
            </div>
          </div>
        ))}
        {slotsLeft > 0 && (
          <>
            <button type="button" onClick={() => cameraRef.current?.click()}
              className={`${tile} pressable flex flex-col items-center justify-center gap-1.5 bg-navy text-champagne ring-1 ring-[#c9a96c]/40 ring-inset`}>
              <Icon name="camera" className="h-7 w-7" />
              <span className="text-xs font-medium">Take photo</span>
            </button>
            {slotsLeft > 1 && (
              <button type="button" onClick={() => galleryRef.current?.click()}
                className={`${tile} pressable flex flex-col items-center justify-center gap-1.5 bg-surface-2 text-muted ring-1 ring-line ring-inset`}>
                <Icon name="image" className="h-7 w-7" />
                <span className="text-xs font-medium">From gallery</span>
              </button>
            )}
          </>
        )}
      </div>
      <p className="mt-2.5 t-caption text-faint">Optional · up to {MAX_PHOTOS} photos · {photos.length}/{MAX_PHOTOS} added</p>
      {/* capture opens the camera straight away on phones; the gallery input lets people pick existing photos */}
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden
        onChange={(e) => { handleFiles(e.target.files); e.target.value = '' }} />
      <input ref={galleryRef} type="file" accept="image/*" multiple hidden
        onChange={(e) => { handleFiles(e.target.files); e.target.value = '' }} />
    </div>
  )
}
