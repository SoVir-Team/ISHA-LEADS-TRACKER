// Getting an exported file out of the app: download it, or hand it to the phone's share sheet.

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export const canShareFile = (file) => Boolean(navigator.canShare?.({ files: [file] }))

// Must be called straight from a tap. Closing the share sheet is not an error.
export async function shareFile(file) {
  try {
    await navigator.share({ files: [file], title: file.name })
  } catch (err) {
    if (err?.name !== 'AbortError') throw err
  }
}

// Share the file; if the browser refuses for any reason (a blocked file type, no share target), save it
// instead so the person is never stuck. Returns 'shared' or 'downloaded'.
export async function shareOrDownload(file, download = (f) => downloadBlob(f, f.name)) {
  try {
    await shareFile(file)
    return 'shared'
  } catch (err) {
    console.warn('Sharing failed, downloading instead:', err?.name)
    download(file)
    return 'downloaded'
  }
}
