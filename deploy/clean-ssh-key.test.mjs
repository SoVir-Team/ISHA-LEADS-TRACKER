import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cleanKey } from './clean-ssh-key.mjs';

// A real throwaway key, so "valid" means ssh-keygen can actually read it.
const dir = mkdtempSync(join(tmpdir(), 'clean-key-'));
execFileSync('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', 'test', '-f', join(dir, 'key')]);
const original = readFileSync(join(dir, 'key'), 'utf8');
const publicKey = readFileSync(join(dir, 'key.pub'), 'utf8').split(' ').slice(0, 2).join(' ');
test.after(() => rmSync(dir, { recursive: true, force: true }));

function publicKeyOf(privateKeyText) {
  const file = join(dir, 'check');
  writeFileSync(file, privateKeyText, { mode: 0o600 });
  return execFileSync('ssh-keygen', ['-y', '-f', file], { encoding: 'utf8' }).trim().split(' ').slice(0, 2).join(' ');
}

test('a correctly pasted key comes out unchanged', () => {
  assert.equal(cleanKey(original), original);
});

test('Windows line endings and trailing spaces from a terminal copy are removed', () => {
  const messy = original.split('\n').map((l) => l + '   ').join('\r\n');
  assert.equal(publicKeyOf(cleanKey(messy)), publicKey);
});

test('a key copied as one line (line breaks turned into spaces) is rebuilt', () => {
  const oneLine = original.trim().split('\n').join(' ');
  assert.equal(publicKeyOf(cleanKey(oneLine)), publicKey);
});

test('blank lines and indentation around the key are ignored', () => {
  const padded = '\n\n' + original.split('\n').map((l) => '  ' + l).join('\n') + '\n\n';
  assert.equal(publicKeyOf(cleanKey(padded)), publicKey);
});

test('text that is not a private key is refused with a clear message', () => {
  assert.throws(() => cleanKey('ssh-ed25519 AAAA... this is a public key'), /BEGIN OPENSSH PRIVATE KEY/);
  assert.throws(() => cleanKey(''), /BEGIN OPENSSH PRIVATE KEY/);
});
