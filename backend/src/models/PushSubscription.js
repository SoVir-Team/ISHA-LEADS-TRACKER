import mongoose from 'mongoose';

// One phone or browser that agreed to notifications. The endpoint is its delivery address.
const pushSubscriptionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    endpoint: { type: String, required: true, unique: true, maxlength: 1000 },
    keys: { p256dh: { type: String, required: true, maxlength: 200 }, auth: { type: String, required: true, maxlength: 100 } },
  },
  { timestamps: true }
);

export default mongoose.models.PushSubscription || mongoose.model('PushSubscription', pushSubscriptionSchema);
