import mongoose from 'mongoose';

const clinicalNoteSchema = new mongoose.Schema({
  clinic: { type: mongoose.Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
  subjective: { type: String, trim: true, maxlength: 4000 },
  objective: { type: String, trim: true, maxlength: 4000 },
  assessment: { type: String, required: true, trim: true, maxlength: 4000 },
  plan: { type: String, required: true, trim: true, maxlength: 4000 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });
clinicalNoteSchema.index({ clinic: 1, patient: 1, createdAt: -1 });

export default mongoose.model('ClinicalNote', clinicalNoteSchema);
