import mongoose from 'mongoose';
const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  emailVerified: { type: Boolean, default: false },
  otpHash: String, otpExpiresAt: Date, otpAttempts: { type: Number, default: 0 },
  totpSecret: String, totpEnabled: { type: Boolean, default: false }, lastTotpCounter: Number,
  loginChallengeHash: String, loginOtpHash: String, loginChallengeExpiresAt: Date,
}, { timestamps: true });
export default mongoose.model('User', userSchema);
