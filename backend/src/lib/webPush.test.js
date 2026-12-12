import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createECDH, randomBytes } from 'node:crypto';
import { generateVAPIDKeys } from 'web-push';
import { sendPush, pushConfigured } from './webPush.js';

test('a push is encrypted, signed and sent to the phone address', async () => {
  const keys = generateVAPIDKeys();
  process.env.VAPID_PUBLIC_KEY = keys.publicKey;
  process.env.VAPID_PRIVATE_KEY = keys.privateKey;
  assert.equal(pushConfigured(), true);
  const phone = createECDH('prime256v1');
  const subscription = {
    endpoint: 'https://127.0.0.1:1/nobody-listens',
    keys: { p256dh: phone.generateKeys('base64url'), auth: randomBytes(16).toString('base64url') },
  };
  // Everything up to the network works: the only failure is that nothing is listening there.
  await assert.rejects(sendPush(subscription, { title: 't' }), { code: 'ECONNREFUSED' });
});
