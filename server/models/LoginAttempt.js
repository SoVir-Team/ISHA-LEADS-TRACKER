import mongoose from 'mongoose';

// One record per failed login. MongoDB deletes each record automatically after 15 minutes.
// Stored in the database (not in memory) because Netlify runs many short-lived copies of the API.
export const ATTEMPT_WINDOW_SECONDS = 15 * 60;

const loginAttemptSchema = new mongoose.Schema({
  key: { type: String, required: true, index: true }, // "email:<address>" or "ip:<address>"
  createdAt: { type: Date, default: Date.now, expires: ATTEMPT_WINDOW_SECONDS },
});

export default mongoose.models.LoginAttempt || mongoose.model('LoginAttempt', loginAttemptSchema);
