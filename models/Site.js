import mongoose from 'mongoose';

const siteSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  slug: { type: String, required: true, unique: true },
  html: { type: String, required: true },
}, { timestamps: true });

export default mongoose.model('Site', siteSchema);
