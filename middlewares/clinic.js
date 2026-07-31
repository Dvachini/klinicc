import Membership from '../models/Membership.js';

export const requireClinicMember = async (req, res, next) => {
  const membership = await Membership.findOne({ clinic: req.params.clinicId, user: req.user.id, status: 'active' });
  if (!membership) return res.status(403).json({ msg: 'Akses klinik diperlukan.' });
  req.membership = membership;
  return next();
};

export const requireClinicManager = (req, res, next) => {
  if (!['owner', 'admin'].includes(req.membership.role)) return res.status(403).json({ msg: 'Akses pengurus klinik diperlukan.' });
  return next();
};
