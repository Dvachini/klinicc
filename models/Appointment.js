import mongoose from 'mongoose';

const appointmentSchema = new mongoose.Schema({
  clinic: { type: mongoose.Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
  patientName: { type: String, required: true, trim: true, maxlength: 120 },
  patientPhone: { type: String, required: true, trim: true, maxlength: 30 },
  startsAt: { type: Date, required: true, index: true },
  reason: { type: String, trim: true, maxlength: 500 },
  status: { type: String, enum: ['requested', 'confirmed', 'completed', 'cancelled'], default: 'requested' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });
appointmentSchema.index({ clinic: 1, startsAt: 1 });

export default mongoose.model('Appointment', appointmentSchema);
