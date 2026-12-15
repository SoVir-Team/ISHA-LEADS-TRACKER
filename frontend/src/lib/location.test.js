import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getCurrentPosition, locationErrorMessage, mapsHref, findMapsLink, mapsPickHref, parseCoordinates, parsePlusCode, readPaste, toPosition } from './location.js'

test('each location error gets a plain message', () => {
  assert.equal(locationErrorMessage({ code: 1 }), 'Location is blocked. Allow it in your browser settings, or type the address.')
  for (const code of [2, 3, undefined]) {
    assert.equal(locationErrorMessage({ code }), "Couldn't get your location. Move to an open spot and try again, or type the address.")
  }
})

test('getCurrentPosition resolves with rounded coordinates and the accuracy', async () => {
  let options
  const geo = { getCurrentPosition: (ok, _fail, o) => { options = o; ok({ coords: { latitude: 13.340912345, longitude: 74.742198765, accuracy: 25 } }) } }
  assert.deepEqual(await getCurrentPosition(geo), { lat: 13.340912, lng: 74.742199, accuracy: 25 })
  assert.deepEqual(options, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 })
})

test('getCurrentPosition rejects with the browser error', async () => {
  const geo = { getCurrentPosition: (_ok, fail) => fail({ code: 1 }) }
  await assert.rejects(getCurrentPosition(geo), (e) => e.code === 1)
})

test('mapsHref opens the exact pin when there is one, otherwise searches the address', () => {
  assert.equal(mapsHref({ address: 'x', location: { lat: 13.3409, lng: 74.7421 } }), 'https://www.google.com/maps/search/?api=1&query=13.3409%2C74.7421')
  assert.equal(mapsHref({ address: '12, MG Road & Co #3', location: null }), 'https://www.google.com/maps/search/?api=1&query=12%2C%20MG%20Road%20%26%20Co%20%233')
  assert.equal(mapsHref({ address: 'Udupi' }), 'https://www.google.com/maps/search/?api=1&query=Udupi')
})

test('toPosition rounds a browser position the same way for every source', () => {
  assert.deepEqual(toPosition({ latitude: 13.340912345, longitude: 74.742198765, accuracy: 40 }), { lat: 13.340912, lng: 74.742199, accuracy: 40 })
})

test('parseCoordinates reads the numbers Google Maps copies, with or without spaces', () => {
  assert.deepEqual(parseCoordinates('13.625100, 74.690300'), { lat: 13.6251, lng: 74.6903 })
  assert.deepEqual(parseCoordinates('13.6251,74.6903'), { lat: 13.6251, lng: 74.6903 })
  assert.deepEqual(parseCoordinates('  13.6251   74.6903 \n'), { lat: 13.6251, lng: 74.6903 })
  assert.deepEqual(parseCoordinates('13.340912345, 74.742198765'), { lat: 13.340912, lng: 74.742199 })
  assert.deepEqual(parseCoordinates('-33.8688, 151.2093'), { lat: -33.8688, lng: 151.2093 })
  assert.deepEqual(parseCoordinates('(13.6251, 74.6903)'), { lat: 13.6251, lng: 74.6903 })
})

test('parseCoordinates reads degrees, minutes and seconds', () => {
  assert.deepEqual(parseCoordinates(`13°37'30.4"N 74°41'25.1"E`), { lat: 13.625111, lng: 74.690306 })
  assert.deepEqual(parseCoordinates(`33°52'07.7"S 151°12'33.5"E`), { lat: -33.868806, lng: 151.209306 })
})

test('parseCoordinates reads full Google Maps links, preferring the place over the screen centre', () => {
  assert.deepEqual(parseCoordinates('https://www.google.com/maps/@13.6251,74.6903,17z'), { lat: 13.6251, lng: 74.6903 })
  assert.deepEqual(
    parseCoordinates('https://www.google.com/maps/place/X/@13.62,74.69,17z/data=!3m1!4b1!4m6!3m5!8m2!3d13.6251!4d74.6903'),
    { lat: 13.6251, lng: 74.6903 },
  )
  assert.deepEqual(parseCoordinates('https://maps.google.com/?q=13.6251,74.6903'), { lat: 13.6251, lng: 74.6903 })
  assert.deepEqual(parseCoordinates('https://www.google.com/maps/search/?api=1&query=13.6251%2C74.6903'), { lat: 13.6251, lng: 74.6903 })
})

test('parseCoordinates spots share links, which hide the point', () => {
  assert.deepEqual(parseCoordinates('https://maps.app.goo.gl/AbC123xyz'), { error: 'share-link' })
  assert.deepEqual(parseCoordinates('https://goo.gl/maps/AbC123'), { error: 'share-link' })
})

test('parseCoordinates refuses anything that is not a real point', () => {
  for (const text of ['', '   ', 'Manoor', '13.6251', '91, 74', '13, 181', '0, 0', '12 MG Road, 576221', 'https://example.com', null, undefined]) {
    assert.equal(parseCoordinates(text), null, String(text))
  }
})

test('mapsPickHref starts Google Maps at the pin, else the address, else the area, else plain Maps', () => {
  const base = 'https://www.google.com/maps/search/?api=1&query='
  assert.equal(mapsPickHref({ location: { lat: 13.6251, lng: 74.6903 }, address: 'x', area: 'y' }), `${base}13.6251%2C74.6903`)
  assert.equal(mapsPickHref({ location: null, address: ' Koteshwara & Co ', area: 'y' }), `${base}Koteshwara%20%26%20Co`)
  assert.equal(mapsPickHref({ location: null, address: '  ', area: 'Manoor' }), `${base}Manoor`)
  assert.equal(mapsPickHref({ location: null, address: '', area: '' }), 'https://www.google.com/maps')
  assert.equal(mapsPickHref({}), 'https://www.google.com/maps')
})

test('a Plus Code copied from Google Maps is picked out, with the town beside it', () => {
  assert.deepEqual(parsePlusCode('8PJQ+MMQ Udupi, Karnataka'), { code: '8PJQ+MMQ', near: 'Udupi, Karnataka' })
  assert.deepEqual(parsePlusCode(' 8pjq+mmq, Udupi '), { code: '8PJQ+MMQ', near: 'Udupi' })
  assert.deepEqual(parsePlusCode('Nazir Manzil, 8PJQ+MM Brahmagiri, Udupi 576101'), { code: '8PJQ+MM', near: 'Brahmagiri, Udupi 576101' })
  assert.deepEqual(parsePlusCode('7J5P8PJQ+MMQ'), { code: '7J5P8PJQ+MMQ', near: '' })
  for (const not of ['', 'Brahmagiri, Udupi', '13.6251, 74.6903', '+91 98765 43210', '8PJQ+M']) assert.equal(parsePlusCode(not), null, not)
})

test('a Google Maps link is found in whatever staff copied', () => {
  const short = 'https://maps.app.goo.gl/DkRaEGPcPuyA6XFA8'
  assert.equal(findMapsLink(short), short)
  assert.equal(findMapsLink(`Chitpady, Udupi\n${short}`), short, 'the share text from the phone has the name above the link')
  assert.equal(findMapsLink(`Look: ${short}?g_st=ic.`), `${short}?g_st=ic`, 'a full stop after the link is not part of it')
  assert.equal(findMapsLink('(https://www.google.com/maps/place/13.33,74.73/@13.33,74.73,17z)'), 'https://www.google.com/maps/place/13.33,74.73/@13.33,74.73,17z')
  assert.equal(findMapsLink('https://maps.google.com/?ll=13.33,74.73'), 'https://maps.google.com/?ll=13.33,74.73')
  for (const not of ['', 'Udupi', '13.6251, 74.6903', '8PJQ+MMQ Udupi', 'https://example.com/maps/x', 'https://maps.app.goo.gl.evil.com/x']) {
    assert.equal(findMapsLink(not), null, not)
  }
})

test('readPaste tells a link, numbers, a Plus Code and nonsense apart', () => {
  const short = 'https://maps.app.goo.gl/DkRaEGPcPuyA6XFA8'
  assert.deepEqual(readPaste(short), { type: 'link', link: short })
  assert.deepEqual(readPaste('13.6251, 74.6903'), { type: 'point', point: { lat: 13.6251, lng: 74.6903 } })
  assert.deepEqual(readPaste('8PJQ+MMQ Udupi, Karnataka'), { type: 'plus', plus: { code: '8PJQ+MMQ', near: 'Udupi, Karnataka' } })
  for (const none of ['', '   ', 'Chitpady, Udupi, Karnataka 576101', '9876543210']) assert.deepEqual(readPaste(none), { type: 'none' }, none)
})
