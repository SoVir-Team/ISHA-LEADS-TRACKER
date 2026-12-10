import mongoose from 'mongoose';

export const LEAD_STATUSES = ['Interested', 'Not Interested', 'Follow-up'];
export const MAX_PHOTOS = 3;

const photoSchema = new mongoose.Schema(
  { url: { type: String, required: true }, publicId: { type: String, required: true } },
  { _id: false }
);

const leadSchema = new mongoose.Schema(
  {
    ownerName: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, required: true, trim: true, match: [/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'] },
    address: { type: String, required: true, trim: true, maxlength: 500 },
    status: { type: String, enum: LEAD_STATUSES, required: true },
    remarks: { type: String, trim: true, maxlength: 2000, default: '' },
    photos: {
      type: [photoSchema],
      default: [],
      validate: [(v) => v.length <= MAX_PHOTOS, `At most ${MAX_PHOTOS} photos allowed`],
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

leadSchema.index({ createdBy: 1, createdAt: -1 });
leadSchema.index({ createdAt: -1 });
leadSchema.index({ status: 1 });

export default mongoose.models.Lead || mongoose.model('Lead', leadSchema);
