import mongoose from 'mongoose';

import { hashPassword, normalizeEmail } from '../auth.js';
import User from '../models/User.js';

const [name, email, password] = process.argv.slice(2);

if (!name || !email || !password || !process.env.MONGODB_URI) {
  console.error('Usage: npm run admin -- "Admin Name" email@example.com "long-password"');
  process.exit(1);
}

await mongoose.connect(process.env.MONGODB_URI);
await User.findOneAndUpdate(
  { email: normalizeEmail(email) },
  {
    name,
    email: normalizeEmail(email),
    passwordHash: await hashPassword(password),
    role: 'admin',
    status: 'approved',
    emailVerified: true,
  },
  { upsert: true, runValidators: true },
);
await mongoose.disconnect();
console.log('Admin account ready.');
