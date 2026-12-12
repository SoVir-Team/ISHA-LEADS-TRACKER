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

export function mapsHref(lead) {
  const { location } = lead
  const query = location ? `${location.lat},${location.lng}` : lead.address
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}
