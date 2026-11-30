import mongoose from 'mongoose';

const dentalChartSchema = new mongoose.Schema({
  clinic: { type: mongoose.Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, unique: true },
  teeth: [{
    tooth: { type: String, required: true, maxlength: 2 },
    status: { type: String, required: true, enum: ['sound', 'caries', 'restored', 'missing', 'extracted', 'crown', 'root-canal', 'denture'] },
    surfaces: [{ type: String, enum: ['M', 'D', 'B', 'L', 'O', 'I'] }],
    note: { type: String, maxlength: 300 },
  }],
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

dentalChartSchema.index({ clinic: 1, patient: 1 }, { unique: true });
export default mongoose.model('DentalChart', dentalChartSchema);
