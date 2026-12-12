import mongoose from 'mongoose';

export const FOLLOW_UPS = ['1st Follow-up', '2nd Follow-up', '3rd Follow-up'];
export const LEAD_STATUSES = ['Interested', 'Not Interested', ...FOLLOW_UPS, 'Completed'];
export const MAX_PHOTOS = 3;

const photoSchema = new mongoose.Schema(
  { url: { type: String, required: true }, publicId: { type: String, required: true } },
  { _id: false }
);

const locationSchema = new mongoose.Schema(
  {
    lat: { type: Number, required: true, min: -90, max: 90 },
    lng: { type: Number, required: true, min: -180, max: 180 },
  },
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
    area: { type: String, trim: true, maxlength: 60, default: '' },
    // Site location: the GPS point where staff stood when they tapped "Use my current location".
    location: { type: locationSchema, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Whoever saved the last edit (the lead's creator or an admin).
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    // Soft delete: a deleted lead sits in the Bin for 30 days and can be restored.
    deletedAt: { type: Date, default: null },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

leadSchema.index({ createdBy: 1, createdAt: -1 });
leadSchema.index({ createdAt: -1 });
leadSchema.index({ status: 1 });
leadSchema.index({ area: 1, createdAt: -1 });
leadSchema.index({ deletedAt: 1 });
leadSchema.index({ phone: 1 }); // duplicate check

export default mongoose.models.Lead || mongoose.model('Lead', leadSchema);
