import { parseCookies, readSession } from '../auth.js';
import User from '../models/User.js';

export const cookieName = 'klini_session';

export const requireUser = async (req, res, next) => {
  const userId = readSession(parseCookies(req.get('cookie'))[cookieName], process.env.SESSION_SECRET);
  if (!userId) return res.status(401).json({ msg: 'Log masuk diperlukan.' });

  const user = await User.findById(userId);
  if (!user) return res.status(401).json({ msg: 'Sesi tidak sah.' });

  req.user = user;
  return next();
};

export const requireAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') return res.status(403).json({ msg: 'Akses admin diperlukan.' });
  return next();
};
