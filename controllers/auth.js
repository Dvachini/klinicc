import { canLogin, hashPassword, normalizeEmail, signSession, verifyPassword } from '../auth.js';
import { cookieName } from '../middlewares/auth.js';
import User from '../models/User.js';

const setSession = (res, userId) => res.cookie(cookieName, signSession(userId, process.env.SESSION_SECRET), {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

// POST /api/auth/register
const register = async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    if (name.length < 2 || name.length > 80) throw new Error('Nama mesti 2–80 aksara.');

    await User.create({
      name,
      email: normalizeEmail(req.body.email),
      passwordHash: await hashPassword(req.body.password),
    });
    return res.status(201).json({ msg: 'Permohonan diterima. Tunggu kelulusan admin.' });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ msg: 'E-mel sudah didaftarkan.' });
    return res.status(400).json({ msg: error.message });
  }
};

// POST /api/auth/login
const login = async (req, res) => {
  try {
    const user = await User.findOne({ email: normalizeEmail(req.body.email) });
    if (!user || !await verifyPassword(req.body.password, user.passwordHash)) {
      return res.status(401).json({ msg: 'E-mel atau kata laluan salah.' });
    }
    if (!canLogin(user)) {
      return res.status(403).json({ msg: user.status === 'rejected' ? 'Permohonan ditolak.' : 'Akaun menunggu kelulusan admin.' });
    }

    setSession(res, user.id);
    return res.json({ user: { name: user.name, email: user.email, role: user.role } });
  } catch (error) {
    return res.status(400).json({ msg: error.message });
  }
};

// GET /api/auth/session
const getSession = (req, res) => res.json({
  user: { name: req.user.name, email: req.user.email, role: req.user.role },
});

// POST /api/auth/logout
const logout = (req, res) => res.clearCookie(cookieName).status(204).end();

export { getSession, login, logout, register };
