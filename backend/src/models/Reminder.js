import mongoose from 'mongoose';

export const NOTE_MAX = 500;

// A note a person wants to be told about at dueAt. Only they ever see it.
const reminderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    lead: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', default: null },
    note: { type: String, required: true, trim: true, maxlength: NOTE_MAX },
    dueAt: { type: Date, required: true },
    done: { type: Boolean, default: false },
    // Set by the sender: claimedAt while one API copy is sending, sentAt once it has gone out.
    claimedAt: { type: Date, default: null },
    sentAt: { type: Date, default: null },
    attempts: { type: Number, default: 0 },
  },
  { timestamps: true }
);

reminderSchema.index({ sentAt: 1, done: 1, dueAt: 1 }); // the sender
reminderSchema.index({ user: 1, dueAt: 1 }); // a person's list

export default mongoose.models.Reminder || mongoose.model('Reminder', reminderSchema);
