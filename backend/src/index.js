// Runs the API as a normal Node server: local development and the VPS (Docker).
import mongoose from 'mongoose';
import app from './app.js';
import { connectDB } from './db.js';
import { startReminderScheduler } from './lib/reminderScheduler.js';
import { pushConfigured, sendPush } from './lib/webPush.js';
import { gracefulStop } from './lib/shutdown.js';

const port = process.env.API_PORT || 5000;
// On the VPS LISTEN_HOST=127.0.0.1: only the web server on the same machine can reach the API.
const host = process.env.LISTEN_HOST || undefined;
const server = app.listen(port, host, () => console.log(`API running on http://${host || 'localhost'}:${port}/api`));

// Both API copies check for due reminders; each reminder is claimed by only one of them.
const stopReminders = pushConfigured() ? startReminderScheduler(sendPush, connectDB) : () => {};
if (!pushConfigured()) console.log('Reminders will not be sent: VAPID keys are not set');

// Docker sends SIGTERM before replacing a container: finish what's running, then exit.
let stopping = false;
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, async () => {
    if (stopping) return;
    stopping = true;
    stopReminders();
    console.log(`${signal} received, finishing open requests`);
    await gracefulStop(server, () => mongoose.disconnect());
    process.exit(0);
  });
}
