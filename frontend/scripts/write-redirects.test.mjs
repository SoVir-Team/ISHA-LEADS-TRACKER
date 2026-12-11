import { test } from 'node:test';
import assert from 'node:assert/strict';
import { previewRedirects } from './write-redirects.mjs';

test('production builds send /api to the VPS (netlify.toml), so no override', () => {
  assert.equal(previewRedirects('production'), null);
});

test('local and CI builds write nothing', () => {
  assert.equal(previewRedirects(undefined), null);
});

test('previews keep using the Netlify Function and its test database', () => {
  for (const ctx of ['branch-deploy', 'deploy-preview']) {
    assert.equal(previewRedirects(ctx), '/api/*  /.netlify/functions/api/:splat  200!\n');
  }
});
