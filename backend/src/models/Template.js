import mongoose from 'mongoose';
import { LEAD_STATUSES } from './Lead.js';

export const MAX_TEMPLATES = 10;
export const TITLE_MAX = 30;
export const BODY_MAX = 1000;

// A WhatsApp message a staff member sends often, saved under a short title. Only they see it.
const templateSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: TITLE_MAX },
    body: { type: String, required: true, maxlength: BODY_MAX },
    // Shown first (as "Suggested") for leads at this status. Empty: no particular status.
    status: { type: String, enum: ['', ...LEAD_STATUSES], default: '' },
  },
  { timestamps: true }
);

templateSchema.index({ user: 1, createdAt: 1 });

export default mongoose.models.Template || mongoose.model('Template', templateSchema);
