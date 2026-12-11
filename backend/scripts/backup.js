// Exports all leads and users (without password hashes) to ./backup/*.json.
// Run by the weekly GitHub Action, or manually: npm run backup
import { mkdirSync, writeFileSync } from 'node:fs';
import mongoose from 'mongoose';
import { connectDB } from '../src/db.js';
import Lead from '../src/models/Lead.js';
import User from '../src/models/User.js';

await connectDB();
mkdirSync('backup', { recursive: true });
const [leads, users] = await Promise.all([Lead.find().lean(), User.find().lean()]);
writeFileSync('backup/leads.json', JSON.stringify(leads, null, 1));
writeFileSync('backup/users.json', JSON.stringify(users, null, 1));
console.log(`Backed up ${leads.length} leads and ${users.length} users`);
await mongoose.disconnect();
