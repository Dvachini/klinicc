import mongoose from 'mongoose';

const membershipSchema = new mongoose.Schema({
  clinic: { type: mongoose.Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  role: { type: String, enum: ['owner', 'admin', 'staff'], required: true },
  status: { type: String, enum: ['active', 'invited'], default: 'active' },
}, { timestamps: true });
membershipSchema.index({ clinic: 1, user: 1 }, { unique: true });

export default mongoose.model('Membership', membershipSchema);
