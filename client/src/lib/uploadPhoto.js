import { api } from '../api'

// Shrinks a phone photo (often 3–5 MB) to roughly 250 KB before upload.
export async function compressImage(file) {
  // Loaded only when a photo is added, keeping the first page load small.
  const { default: imageCompression } = await import('browser-image-compression')
  return imageCompression(file, {
    maxWidthOrHeight: 1600,
    maxSizeMB: 0.3,
    initialQuality: 0.8,
    fileType: 'image/jpeg',
    useWebWorker: true,
  })
}

// Uploads straight from the phone to Cloudinary using a signature from our server.
export async function uploadPhoto(file) {
  const compressed = await compressImage(file)
  const sig = await api('/uploads/sign', { method: 'POST' })

  const form = new FormData()
  form.append('file', compressed)
  form.append('api_key', sig.apiKey)
  form.append('timestamp', sig.timestamp)
  form.append('signature', sig.signature)
  form.append('folder', sig.folder)

  let res
  try {
    res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`, { method: 'POST', body: form })
  } catch {
    throw new Error('Photo upload failed. Check your network and try again.')
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error?.message || 'Photo upload failed')
  return { url: data.secure_url, publicId: data.public_id }
}
