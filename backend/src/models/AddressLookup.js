import mongoose from 'mongoose';

// One record per address lookup, deleted automatically after 10 minutes.
// Caps each person's lookups so the free Geoapify allowance (3,000 a day) can't be used up.
// Stored in the database because more than one copy of the API runs at once.
export const LOOKUP_WINDOW_SECONDS = 10 * 60;
export const LOOKUPS_PER_WINDOW = 20;

const addressLookupSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  createdAt: { type: Date, default: Date.now, expires: LOOKUP_WINDOW_SECONDS },
});

export default mongoose.models.AddressLookup || mongoose.model('AddressLookup', addressLookupSchema);
