import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema({
  clinic: { type: mongoose.Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
  amountCents: { type: Number, required: true, min: 1, max: 100_000_000 },
  method: { type: String, required: true, enum: ['cash', 'card', 'bank_transfer', 'online', 'other'] },
  description: { type: String, required: true, enum: ['Consultation', 'Deposit', 'Treatment', 'Refund', 'Other'] },
  reference: { type: String, trim: true, maxlength: 120 },
  receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });
paymentSchema.index({ clinic: 1, patient: 1, createdAt: -1 });

export default mongoose.model('Payment', paymentSchema);
