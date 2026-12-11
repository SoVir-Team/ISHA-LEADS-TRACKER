// Fills in the Area of older leads by guessing it from the end of the address
// ("12, Lake Road, Udupi" -> "Udupi").
//   npm run backfill-areas              -> only PRINTS the guesses, changes nothing
//   npm run backfill-areas -- --apply   -> saves them
// Leads whose address has no clear area are left as "No area"; fix those from Edit.
import mongoose from 'mongoose';
import { connectDB } from '../src/db.js';
import Lead from '../src/models/Lead.js';
import { guessArea } from '../src/lib/leadRules.js';

const apply = process.argv.includes('--apply');
await connectDB();

const leads = await Lead.find({ area: { $in: ['', null] } }).select('address').lean();

// Group the guesses so the same town is spelled one way.
const spelling = new Map();
const updates = [];
const skipped = [];
for (const l of leads) {
  const guess = guessArea(l.address);
  if (!guess) { skipped.push(l.address); continue; }
  const key = guess.toLowerCase();
  if (!spelling.has(key)) spelling.set(key, guess);
  updates.push({ id: l._id, area: spelling.get(key) });
}

const counts = {};
for (const u of updates) counts[u.area] = (counts[u.area] || 0) + 1;
console.log(`${leads.length} leads have no area.`);
console.log(`Can guess ${updates.length}:`);
for (const [area, n] of Object.entries(counts).sort((a, b) => b[1] - a[1])) console.log(`  ${area}: ${n}`);
if (skipped.length) {
  console.log(`No clear area in ${skipped.length} addresses, for example:`);
  for (const a of skipped.slice(0, 10)) console.log(`  - ${a}`);
}

if (apply && updates.length) {
  await Lead.bulkWrite(updates.map((u) => ({ updateOne: { filter: { _id: u.id }, update: { $set: { area: u.area } } } })));
  console.log(`Saved the area on ${updates.length} leads.`);
} else if (updates.length) {
  console.log('\nNothing was changed. Run again with --apply to save these.');
}
await mongoose.disconnect();
