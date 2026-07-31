import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema({
  selector: { type: String, required: true, unique: true },
  verifierHash: { type: String, required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  csrfToken: { type: String, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { timestamps: true });

export default mongoose.model('Session', sessionSchema);
