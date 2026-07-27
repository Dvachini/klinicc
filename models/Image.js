import mongoose from 'mongoose';

const imageSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  key: { type: String, required: true, unique: true },
  name: { type: String, required: true, trim: true, maxlength: 180 },
  contentType: { type: String, enum: ['image/webp'], required: true },
  size: { type: Number, required: true, min: 1 },
  width: { type: Number, required: true, min: 1 },
  height: { type: Number, required: true, min: 1 },
}, { timestamps: true });

export default mongoose.model('Image', imageSchema);
