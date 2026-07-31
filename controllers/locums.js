import { cleanDateRange, cleanText } from '../clinic.js';
import Locum from '../models/Locum.js';

const searchLocums = async (req, res) => {
  const query = { status: 'open', startsAt: { $gte: new Date() } };
  const locums = await Locum.find(query).select('-applicants').populate('clinic', 'name city state').sort('startsAt').limit(50).lean();
  return res.json({ locums });
};
const listClinicLocums = async (req, res) => res.json({ locums: await Locum.find({ clinic: req.params.clinicId }).populate('applicants.user', 'name email').sort('-startsAt').lean() });
const createLocum = async (req, res) => {
  const range = cleanDateRange(req.body.startsAt, req.body.endsAt);
  const rate = Number(req.body.rate);
  if (!Number.isFinite(rate) || rate < 0 || rate > 100000) return res.status(400).json({ msg: 'Kadar tidak sah.' });
  const locum = await Locum.create({ clinic: req.params.clinicId, createdBy: req.user.id, title: cleanText(req.body.title, 'Tajuk', 2, 120), notes: String(req.body.notes || '').trim().slice(0, 1000), rate, ...range });
  return res.status(201).json({ locum });
};
const applyLocum = async (req, res) => {
  const locum = await Locum.findOneAndUpdate(
    { _id: req.params.id, status: 'open', 'applicants.user': { $ne: req.user.id } },
    { $push: { applicants: { user: req.user.id } } },
    { new: true },
  );
  if (!locum) return res.status(404).json({ msg: 'Iklan tiada atau sudah dipohon.' });
  return res.status(201).json({ msg: 'Permohonan dihantar.' });
};
export { applyLocum, createLocum, listClinicLocums, searchLocums };
