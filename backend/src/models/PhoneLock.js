import mongoose from 'mongoose';

// Held while a lead with this phone number is being saved. The unique _id lets only one holder in,
// across both API copies. MongoDB also sweeps away anything left behind.
const phoneLockSchema = new mongoose.Schema({
  _id: { type: String }, // the phone number, or another key (see lib/phoneLock.js)
  createdAt: { type: Date, default: Date.now, expires: 60 },
});

export default mongoose.models.PhoneLock || mongoose.model('PhoneLock', phoneLockSchema);
