import mongoose from 'mongoose';

const opsContextSchema = new mongoose.Schema({
  clinic: { type: mongoose.Schema.Types.ObjectId, ref: 'Clinic', required: true, unique: true },
  tone: { type: String, trim: true, maxlength: 120 },
  signOff: { type: String, trim: true, maxlength: 120 },
  neverSay: { type: String, trim: true, maxlength: 500 },
  hours: { type: String, trim: true, maxlength: 500 },
  bookingRules: { type: String, trim: true, maxlength: 2000 },
  firstVisitNote: { type: String, trim: true, maxlength: 1000 },
  firstVisitStoryUrl: { type: String, trim: true, maxlength: 300 },
  escalateKeywords: [{ type: String, trim: true, maxlength: 40 }],
  examples: [{ type: String, trim: true, maxlength: 1000 }],
  prices: [{ _id: false, item: { type: String, required: true, trim: true, maxlength: 80 }, priceCents: { type: Number, required: true, min: 0, max: 10_000_000 } }],
  slotTimes: [{ type: String, match: /^([01]\d|2[0-3]):[0-5]\d$/ }],
  workDays: [{ type: Number, min: 0, max: 6 }],
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

export default mongoose.model('OpsContext', opsContextSchema);
