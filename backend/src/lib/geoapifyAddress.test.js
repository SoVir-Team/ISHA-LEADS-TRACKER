import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addressFromGeoapify } from './geoapifyAddress.js';

// Shapes copied from real Geoapify replies around Udupi.
const udupi = {
  name: 'Nazir Manzil', street: 'The Icon Driveway', city: 'Udupi', county: 'Udupi taluku',
  state: 'Karnataka', postcode: '576101', country: 'India',
};
const manipal = { name: 'Academic Block 1', city: 'Manipal', county: 'Udupi', state: 'Karnataka', country: 'India' };

test('builds one line from the parts, with the city as the area', () => {
  assert.deepEqual(addressFromGeoapify(udupi), {
    address: 'Nazir Manzil, The Icon Driveway, Udupi, Karnataka 576101',
    area: 'Udupi',
  });
});

test('keeps the district when it adds something, and never says India', () => {
  assert.deepEqual(addressFromGeoapify(manipal), { address: 'Academic Block 1, Manipal, Udupi, Karnataka', area: 'Manipal' });
});

test('house number goes before the street; suburb wins as the area', () => {
  const r = addressFromGeoapify({ housenumber: '12', street: 'MG Road', suburb: 'Kunjibettu', city: 'Udupi', state: 'Karnataka' });
  assert.deepEqual(r, { address: '12 MG Road, Kunjibettu, Udupi, Karnataka', area: 'Kunjibettu' });
});

test('town or village works when there is no city', () => {
  assert.equal(addressFromGeoapify({ village: 'Hiriyadka', state: 'Karnataka' }).area, 'Hiriyadka');
});

test('empty or junk input gives empty strings', () => {
  for (const bad of [undefined, null, 'x', 42, {}, { city: 7, street: { a: 1 } }]) {
    assert.deepEqual(addressFromGeoapify(bad), { address: '', area: '' });
  }
});

test('the address is capped at 500 characters and the area at 60', () => {
  const r = addressFromGeoapify({ name: 'a'.repeat(400), street: 'b'.repeat(400), suburb: 'c'.repeat(100) });
  assert.equal(r.address.length, 500);
  assert.equal(r.area.length, 60);
});
