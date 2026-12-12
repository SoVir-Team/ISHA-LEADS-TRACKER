import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getCurrentPosition, locationErrorMessage, mapsHref, toPosition } from './location.js'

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
