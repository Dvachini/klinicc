import mongoose from 'mongoose';

// Log setiap run skill: berapa diurus, ditanda untuk manusia, dilangkau
const opsRunSchema = new mongoose.Schema({
  clinic: { type: mongoose.Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
  skill: { type: String, required: true, enum: ['reply', 'missed-call', 'recall', 'first-visit'] },
  handled: { type: Number, default: 0 },
  flagged: { type: Number, default: 0 },
  skipped: { type: Number, default: 0 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });
opsRunSchema.index({ clinic: 1, createdAt: -1 });

export default mongoose.model('OpsRun', opsRunSchema);
