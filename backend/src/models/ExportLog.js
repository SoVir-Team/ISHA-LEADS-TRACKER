import mongoose from 'mongoose';

// One record per lead export: who took what, and when. It holds the filters and the number of
// leads, never the leads themselves. Also used to limit how often one person can export.
export const EXPORT_MAX = 1000; // leads in one file
export const EXPORTS_PER_WINDOW = 10;
export const EXPORT_WINDOW_MS = 10 * 60 * 1000;
export const EXPORT_LOG_DAYS = 365;

const exportLogSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  userName: { type: String, required: true },
  scope: { type: String, enum: ['mine', 'all'], required: true },
  format: { type: String, enum: ['xlsx', 'pdf'], required: true },
  filters: { type: Object, default: {} },
  count: { type: Number, required: true },
  createdAt: { type: Date, default: Date.now, expires: EXPORT_LOG_DAYS * 24 * 60 * 60 },
}, { minimize: false });

export default mongoose.models.ExportLog || mongoose.model('ExportLog', exportLogSchema);
