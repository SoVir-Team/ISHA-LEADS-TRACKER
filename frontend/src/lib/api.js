// Small fetch wrapper: adds the login token, turns errors into readable messages.
const TOKEN_KEY = 'isha_token'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY))

export async function api(path, { method = 'GET', body } = {}) {
  const headers = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let res
  try {
    res = await fetch(`/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    const err = new Error('No internet connection. Please check your network and try again.')
    err.status = 0
    throw err
  }

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (res.status === 401 && token) {
      setToken(null)
      window.dispatchEvent(new Event('auth:logout'))
    }
    const err = new Error(data.message || 'Something went wrong, please try again')
    err.status = res.status
    err.existingId = data.existingId // set when a lead with the same phone number exists
    throw err
  }
  return data
}

export const STATUSES = ['Interested', 'Not Interested', 'Follow-up']

// Cloudinary can resize/compress on the fly: use small images in lists, bigger in the viewer.
export function photoUrl(url, width) {
  return url?.includes('/upload/') ? url.replace('/upload/', `/upload/f_auto,q_auto,c_limit,w_${width}/`) : url
}

export function formatDate(d, withTime = false) {
  return new Date(d).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  })
}

// "Today", "Yesterday", "3 days ago", or a date for anything older than a week.
export function relativeDate(d) {
  const date = new Date(d)
  const startOf = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const days = Math.round((startOf(new Date()) - startOf(date)) / 86400000)
  if (days <= 0) return `Today, ${date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(date.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) })
}

export const initials = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?'

// A light tap on Android phones (iPhones ignore this).
export const haptic = (ms = 10) => {
  try { navigator.vibrate?.(ms) } catch { /* not supported */ }
}
