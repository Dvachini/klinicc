import mongoose from 'mongoose';

const locumSchema = new mongoose.Schema({
  clinic: { type: mongoose.Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  startsAt: { type: Date, required: true, index: true },
  endsAt: { type: Date, required: true },
  rate: { type: Number, required: true, min: 0, max: 100000 },
  notes: { type: String, trim: true, maxlength: 1000 },
  status: { type: String, enum: ['open', 'closed'], default: 'open' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  applicants: [{ user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, status: { type: String, enum: ['applied', 'accepted', 'rejected'], default: 'applied' }, createdAt: { type: Date, default: Date.now } }],
}, { timestamps: true });

export default mongoose.model('Locum', locumSchema);
