import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeArea, areaFilter, canDelete, canRestore, purgeCutoff, guessArea, UNDO_MS, BIN_DAYS, NO_AREA } from './leadRules.js';

const admin = { _id: 'a1', role: 'admin' };
const ravi = { _id: 's1', role: 'staff' };
const priya = { _id: 's2', role: 'staff' };

test('normalizeArea tidies spacing and capitalisation', () => {
  assert.equal(normalizeArea('  manipal '), 'Manipal');
  assert.equal(normalizeArea('new   town  UDUPI'), 'New Town Udupi');
  assert.equal(normalizeArea(''), '');
  assert.equal(normalizeArea(undefined), '');
  assert.equal(normalizeArea('a'.repeat(80)).length, 60);
});

test('areaFilter matches one area exactly, ignoring case', () => {
  const { area } = areaFilter('udupi');
  assert.ok(area.test('Udupi'));
  assert.ok(!area.test('Udupi East'));
  assert.ok(!area.test('North Udupi'));
});

test('areaFilter escapes regex characters', () => {
  const { area } = areaFilter('a.b');
  assert.ok(!area.test('axb'));
  assert.ok(area.test('A.B'));
});

test('areaFilter "no area" finds leads without one; blank means no filter', () => {
  assert.deepEqual(areaFilter(NO_AREA), { area: { $in: ['', null] } });
  assert.deepEqual(areaFilter(''), {});
  assert.deepEqual(areaFilter(undefined), {});
});

test('canDelete: owner or admin only', () => {
  assert.equal(canDelete({ createdBy: 's1' }, ravi), true);
  assert.equal(canDelete({ createdBy: { _id: 's1' } }, ravi), true);
  assert.equal(canDelete({ createdBy: 's1' }, priya), false);
  assert.equal(canDelete({ createdBy: 's1' }, admin), true);
});

test('canRestore: admin anytime, deleter only within the undo window', () => {
  const now = new Date('2026-12-10T12:00:00Z');
  const recent = { createdBy: 's1', deletedBy: 's1', deletedAt: new Date(now - 60_000) };
  const old = { createdBy: 's1', deletedBy: 's1', deletedAt: new Date(now - UNDO_MS - 1) };
  assert.equal(canRestore(recent, ravi, now), true);
  assert.equal(canRestore(old, ravi, now), false);
  assert.equal(canRestore(recent, priya, now), false);
  assert.equal(canRestore(old, admin, now), true);
  assert.equal(canRestore({ createdBy: 's1', deletedAt: null }, admin, now), false);
});

test('purgeCutoff is BIN_DAYS before now', () => {
  const now = new Date('2026-12-31T00:00:00Z');
  assert.equal(BIN_DAYS, 30);
  assert.equal(purgeCutoff(now).toISOString(), '2026-12-01T00:00:00.000Z');
});

test('guessArea takes the last part of an address', () => {
  assert.equal(guessArea('12, Lake Road, udupi'), 'Udupi');
  assert.equal(guessArea('3, Temple Street, Manipal 576104'), 'Manipal');
  assert.equal(guessArea('Near bus stand'), '');
  assert.equal(guessArea('12, MG Road, 576101'), '');
});
