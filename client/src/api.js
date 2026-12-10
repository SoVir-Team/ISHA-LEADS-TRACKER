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
