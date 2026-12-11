// Rebuilds an OpenSSH private key pasted into a GitHub secret, whatever the copy did to it:
// Windows line endings, trailing spaces, indentation, or all lines joined into one.
// Used by .github/workflows/deploy-api.yml: node deploy/clean-ssh-key.mjs <output file>
// (reads the key from the SSH_PRIVATE_KEY environment variable).
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const BEGIN = '-----BEGIN OPENSSH PRIVATE KEY-----';
const END = '-----END OPENSSH PRIVATE KEY-----';

export function cleanKey(text) {
  const start = text.indexOf(BEGIN);
  const end = text.indexOf(END);
  if (start === -1 || end < start) {
    throw new Error(`SSH_PRIVATE_KEY must be the whole private key, from ${BEGIN} to ${END}`);
  }
  const body = text.slice(start + BEGIN.length, end).replace(/\s+/g, '');
  const lines = body.match(/.{1,70}/g) ?? [];
  return [BEGIN, ...lines, END].join('\n') + '\n';
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    writeFileSync(process.argv[2], cleanKey(process.env.SSH_PRIVATE_KEY ?? ''), { mode: 0o600 });
  } catch (err) {
    console.log(`::error title=SSH_PRIVATE_KEY::${err.message}`);
    process.exit(1);
  }
}
