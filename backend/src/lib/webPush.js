import { sendNotification } from 'web-push';

const SUBJECT = 'https://isha-leads-tracker.netlify.app';

export const pushConfigured = () => Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

export const sendPush = (subscription, payload) =>
  sendNotification({ endpoint: subscription.endpoint, keys: subscription.keys }, JSON.stringify(payload), {
    vapidDetails: { subject: SUBJECT, publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY },
    TTL: 24 * 60 * 60, // a phone that is off gets it when it comes back within a day
    urgency: 'high', // don't hold it back while the phone is dozing
    timeout: 10_000,
  });
