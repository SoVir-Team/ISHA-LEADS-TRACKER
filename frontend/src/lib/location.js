// The phone's current position, and links that open a lead's site in Google Maps.

const round = (n) => Math.round(n * 1e6) / 1e6 // about 10 cm, plenty for a site

// A browser position as { lat, lng, accuracy }, from getCurrentPosition or Chrome's <geolocation> button.
export const toPosition = (coords) => ({ lat: round(coords.latitude), lng: round(coords.longitude), accuracy: coords.accuracy })

// Asks the browser for the position. The permission prompt appears only when this runs.
export function getCurrentPosition(geo = globalThis.navigator?.geolocation) {
  return new Promise((resolve, reject) => {
    geo.getCurrentPosition(
      ({ coords }) => resolve(toPosition(coords)),
      reject,
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    )
  })
}

export function locationErrorMessage(error) {
  if (error?.code === 1) return 'Location is blocked. Allow it in your browser settings, or type the address.'
  return "Couldn't get your location. Move to an open spot and try again, or type the address."
}

// A point in range (and not the empty 0,0), rounded like a GPS reading, or null.
function point(lat, lng) {
  lat = Number(lat)
  lng = Number(lng)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null
  if (lat === 0 && lng === 0) return null
  return { lat: round(lat), lng: round(lng) }
}

const NUM = '(-?\\d{1,3}(?:\\.\\d+)?)'
const PAIR = new RegExp(`^\\(?\\s*${NUM}\\s*[,\\s]\\s*${NUM}\\s*\\)?$`)
const DMS = /(\d{1,3})°\s*(\d{1,2})['′]\s*(\d{1,2}(?:\.\d+)?)["″]?\s*([NS])[\s,]*(\d{1,3})°\s*(\d{1,2})['′]\s*(\d{1,2}(?:\.\d+)?)["″]?\s*([EW])/i
// In a Google Maps link, !3d!4d is the place itself; @ is only where the screen was centred.
const LINK_PATTERNS = [
  /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
  /[?&](?:q|query|ll)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
  /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
]

// What staff copy from Google Maps -> { lat, lng }, { error: 'share-link' } or null.
// Takes "13.6251, 74.6903", 13°37'30.4"N 74°41'25.1"E, or a full Google Maps link.
export function parseCoordinates(text) {
  let s = String(text ?? '').trim()
  if (!s) return null
  if (/maps\.app\.goo\.gl|goo\.gl\/maps/i.test(s)) return { error: 'share-link' }
  try { s = decodeURIComponent(s) } catch { /* keep it as typed */ }

  const pair = s.match(PAIR)
  if (pair) return point(pair[1], pair[2])

  const dms = s.match(DMS)
  if (dms) {
    const deg = (d, m, sec, dir) => (Number(d) + Number(m) / 60 + Number(sec) / 3600) * (/[SW]/i.test(dir) ? -1 : 1)
    return point(deg(dms[1], dms[2], dms[3], dms[4]), deg(dms[5], dms[6], dms[7], dms[8]))
  }

  for (const pattern of LINK_PATTERNS) {
    const m = s.match(pattern)
    if (m) return point(m[1], m[2])
  }
  return null
}

const PLUS_CODE = /(?<![^\s,])(?:[2-9CFGHJMPQRVWX]{4}){1,2}\+[2-9CFGHJMPQRVWX]{2,3}(?![^\s,])/i
const trimCommas = (s) => s.replace(/^[\s,]+|[\s,]+$/g, '')

// A Plus Code copied from Google Maps, e.g. "8PJQ+MMQ Udupi, Karnataka" -> { code, near }, or null.
// `near` is the town beside it, which the server needs to place a short code.
export function parsePlusCode(text) {
  const s = String(text ?? '')
  const m = s.match(PLUS_CODE)
  if (!m) return null
  const near = trimCommas(s.slice(m.index + m[0].length)) || trimCommas(s.slice(0, m.index))
  return { code: m[0].toUpperCase(), near }
}

const MAPS_LINK = /https?:\/\/(?:maps\.app\.goo\.gl|maps\.google\.com|(?:www\.)?google\.(?:com|co\.in)\/maps)(?=[/?#\s]|$)[^\s"'<>]*/i

// The Google Maps link in what staff copied, or null. The phone's share text has the place name above the link.
export function findMapsLink(text) {
  const link = String(text ?? '').match(MAPS_LINK)?.[0]
  return link ? link.replace(/[.,;:!)\]]+$/, '') : null
}

// What staff pasted: a Google Maps link (the server opens it), numbers or degrees, a Plus Code, or nothing usable.
export function readPaste(text) {
  const link = findMapsLink(text)
  if (link) return { type: 'link', link }
  const point = parseCoordinates(text)
  if (point && !point.error) return { type: 'point', point }
  const plus = parsePlusCode(text)
  return plus ? { type: 'plus', plus } : { type: 'none' }
}

// Where the Maps button opens Google Maps: at the saved pin, else the typed address, else the Area.
export function mapsPickHref({ location, address, area } = {}) {
  const query = location ? `${location.lat},${location.lng}` : address?.trim() || area?.trim()
  return query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : 'https://www.google.com/maps'
}

export function mapsHref(lead) {
  const { location } = lead
  const query = location ? `${location.lat},${location.lng}` : lead.address
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}
