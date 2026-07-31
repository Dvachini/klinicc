import { cleanText } from '../clinic.js';
import Appointment from '../models/Appointment.js';

const listAppointments = async (req, res) => res.json({ appointments: await Appointment.find({ clinic: req.params.clinicId }).sort('startsAt').lean() });
const createAppointment = async (req, res) => {
  const startsAt = new Date(req.body.startsAt);
  if (!Number.isFinite(startsAt.getTime())) return res.status(400).json({ msg: 'Masa janji temu tidak sah.' });
  const appointment = await Appointment.create({ clinic: req.params.clinicId, createdBy: req.user.id, patientName: cleanText(req.body.patientName, 'Nama pesakit', 2, 120), patientPhone: cleanText(req.body.patientPhone, 'Telefon', 7, 30), reason: String(req.body.reason || '').trim().slice(0, 500), startsAt });
  return res.status(201).json({ appointment });
};
const updateAppointment = async (req, res) => {
  const allowed = ['requested', 'confirmed', 'completed', 'cancelled'];
  if (!allowed.includes(req.body.status)) return res.status(400).json({ msg: 'Status tidak sah.' });
  const appointment = await Appointment.findOneAndUpdate({ _id: req.params.id, clinic: req.params.clinicId }, { status: req.body.status }, { new: true });
  if (!appointment) return res.status(404).json({ msg: 'Janji temu tidak ditemui.' });
  return res.json({ appointment });
};
export { createAppointment, listAppointments, updateAppointment };
