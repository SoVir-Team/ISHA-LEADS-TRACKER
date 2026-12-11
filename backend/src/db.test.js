import { test } from 'node:test';
import assert from 'node:assert/strict';
import { poolSize } from './db.js';

test('poolSize defaults to 5 and reads DB_POOL_SIZE', () => {
  assert.equal(poolSize({}), 5);
  assert.equal(poolSize({ DB_POOL_SIZE: '10' }), 10);
  assert.equal(poolSize({ DB_POOL_SIZE: 'abc' }), 5);
  assert.equal(poolSize({ DB_POOL_SIZE: '0' }), 5);
});
