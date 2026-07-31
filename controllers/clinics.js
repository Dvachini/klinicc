import { cleanText } from '../clinic.js';
import Clinic from '../models/Clinic.js';
import Membership from '../models/Membership.js';

const listClinics = async (req, res) => {
  const memberships = await Membership.find({ user: req.user.id, status: 'active' }).populate('clinic', 'name city state').lean();
  return res.json({ clinics: memberships.map(({ clinic, role }) => ({ ...clinic, role })) });
};

const createClinic = async (req, res) => {
  const clinic = await Clinic.create({ name: cleanText(req.body.name, 'Nama', 2, 120), city: cleanText(req.body.city, 'Bandar', 2, 80), state: cleanText(req.body.state, 'Negeri', 2, 80), createdBy: req.user.id });
  try {
    await Membership.create({ clinic: clinic.id, user: req.user.id, role: 'owner' });
  } catch (error) {
    await clinic.deleteOne();
    throw error;
  }
  return res.status(201).json({ clinic });
};

export { createClinic, listClinics };
