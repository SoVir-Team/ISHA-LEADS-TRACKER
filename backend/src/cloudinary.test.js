// Checks the Cloudinary API key format before photos are signed. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cloudinaryKeyProblem } from './cloudinary.js';

test('a real Cloudinary API key (digits only) is accepted', () => {
  assert.equal(cloudinaryKeyProblem('123456789012345'), null);
});

test('a missing key is reported', () => {
  assert.match(cloudinaryKeyProblem(undefined), /API key is missing/);
  assert.match(cloudinaryKeyProblem(''), /API key is missing/);
});

test('a key that is really the API secret (letters in it) is reported', () => {
  const secretLike = 'not-a-real-secret'; // made up: never put a real value here
  const problem = cloudinaryKeyProblem(secretLike);
  assert.match(problem, /must be the API key, not the API secret/);
  // The message must never echo the value back.
  assert.equal(problem.includes(secretLike), false);
});
