import mongoose from 'mongoose';

const patientSchema = new mongoose.Schema({
  clinic: { type: mongoose.Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
  medicalRecordNumber: { type: String, required: true, trim: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  phone: { type: String, required: true, trim: true, maxlength: 30 },
  email: { type: String, trim: true, maxlength: 160 },
  idNumber: { type: String, trim: true, maxlength: 40 },
  dateOfBirth: Date,
  address: { type: String, trim: true, maxlength: 500 },
  allergies: { type: String, trim: true, maxlength: 500 },
  medicalAlerts: { type: String, trim: true, maxlength: 500 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });
patientSchema.index({ clinic: 1, medicalRecordNumber: 1 }, { unique: true });
patientSchema.index({ clinic: 1, name: 1 });
patientSchema.index({ clinic: 1, phone: 1 });

export default mongoose.model('Patient', patientSchema);
