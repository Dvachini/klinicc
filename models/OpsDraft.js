import mongoose from 'mongoose';

const opsDraftSchema = new mongoose.Schema({
  clinic: { type: mongoose.Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
  kind: { type: String, required: true, enum: ['reply', 'missed-call', 'recall', 'first-visit'] },
  sourceKey: { type: String, trim: true, maxlength: 120 },
  patientName: { type: String, trim: true, maxlength: 500 },
  phone: { type: String, trim: true, maxlength: 30 },
  summary: { type: String, required: true, trim: true, maxlength: 500 },
  flags: [{ type: String, trim: true, maxlength: 200 }],
  body: { type: String, required: true, trim: true, maxlength: 2000 },
  generatedBy: { type: String, enum: ['template', 'llm'], default: 'template' },
  status: { type: String, enum: ['draft', 'approved', 'sent', 'rejected'], default: 'draft', index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  reviewedAt: Date,
}, { timestamps: true });
opsDraftSchema.index({ clinic: 1, status: 1, createdAt: -1 });
// Elak draf berganda untuk recall / lawatan pertama yang sama
opsDraftSchema.index({ clinic: 1, sourceKey: 1 }, { unique: true, partialFilterExpression: { sourceKey: { $type: 'string' } } });

export default mongoose.model('OpsDraft', opsDraftSchema);
