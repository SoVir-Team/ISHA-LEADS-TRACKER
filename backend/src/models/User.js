import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['admin', 'staff'], default: 'staff' },
    isActive: { type: Boolean, default: true },
    // Staff see only their own leads until the admin switches this on. Admins always see all.
    canViewAll: { type: Boolean, default: false },
    // Logins issued before this time stop working (set when the password changes).
    passwordChangedAt: { type: Date },
  },
  { timestamps: true }
);

userSchema.methods.toPublic = function () {
  return { id: this._id, name: this.name, email: this.email, role: this.role, isActive: this.isActive, canViewAll: this.canViewAll, createdAt: this.createdAt };
};

export default mongoose.models.User || mongoose.model('User', userSchema);
