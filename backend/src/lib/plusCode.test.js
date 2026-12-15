import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPlusCode, isShort, plusCodePoint } from './plusCode.js';

const near = (p, lat, lng, by = 0.0001) => assert.ok(Math.abs(p.lat - lat) < by && Math.abs(p.lng - lng) < by, JSON.stringify(p));

test('a full code is turned into the middle of its square', () => {
  near(plusCodePoint('8FVC9G8F+6X'), 47.365562, 8.524937, 0.00001);
  near(plusCodePoint('8fvc9g8f+6x'), 47.365562, 8.524937, 0.00001);
});

test('a short code is completed from a place nearby, as Google Maps does', () => {
  near(plusCodePoint('9G8F+6X', { lat: 47.4, lng: 8.6 }), 47.365562, 8.524937, 0.00001);
  near(plusCodePoint('8PJQ+MMQ', { lat: 13.3409, lng: 74.7421 }), 13.3317, 74.7392); // Brahmagiri, Udupi
});

test('the nearest match is picked, even across the edge of a one-degree square', () => {
  // A town just north of 14 degrees, a site just south of it.
  const p = plusCodePoint('X2X2+22', { lat: 14.01, lng: 74.5 });
  assert.ok(p.lat < 14 && p.lat > 13.9, JSON.stringify(p));
});

test('only real Plus Codes are accepted', () => {
  assert.ok(isPlusCode('8PJQ+MMQ') && isShort('8PJQ+MMQ'));
  assert.ok(isPlusCode('7J5P8PJQ+MM') && !isShort('7J5P8PJQ+MM'));
  for (const bad of ['', '8PJQ+M', '8PJQMMQ', 'ABCD+EF', '8PJQ+MMQ Udupi', '12+34', 'XXXXXXXX+XX']) assert.equal(isPlusCode(bad), false, bad);
});
