import { hashToken } from '../security.js';
import Session from '../models/Session.js';
export const cookieName = 'klini_session';
const cookie = (header = '') => Object.fromEntries(header.split(';').map((part) => part.trim().split('=')))[cookieName];
export const requireUser = async (req, res, next) => {
  const [selector, verifier] = String(cookie(req.get('cookie')) || '').split('.');
  if (!selector || !verifier) return res.status(401).json({ msg: 'Log masuk diperlukan.' });
  const session = await Session.findOne({ selector, verifierHash: hashToken(verifier), expiresAt: { $gt: new Date() } }).populate('user');
  if (!session?.user) return res.status(401).json({ msg: 'Sesi tidak sah.' });
  req.user = session.user; req.session = session; return next();
};
export const requireCsrf = (req, res, next) => req.get('x-csrf-token') === req.session.csrfToken ? next() : res.status(403).json({ msg: 'Permintaan keselamatan tidak sah.' });
export const requireAdmin = (req, res, next) => req.user.role === 'admin' ? next() : res.status(403).json({ msg: 'Akses admin diperlukan.' });
