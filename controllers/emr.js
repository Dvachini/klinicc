import { cleanClinicalNote, cleanDentalChart, cleanPatient, cleanPayment } from '../emr.js';
import { randomBytes } from 'node:crypto';
import ClinicalNote from '../models/ClinicalNote.js';
import DentalChart from '../models/DentalChart.js';
import Patient from '../models/Patient.js';
import Payment from '../models/Payment.js';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const patientQuery = (clinic, patientId) => ({ _id: patientId, clinic });
const makeMedicalRecordNumber = () => `P-${Date.now().toString(36).toUpperCase()}-${randomBytes(4).toString('hex').toUpperCase()}`;

const listPatients = async (req, res) => {
  if (req.query.q != null && typeof req.query.q !== 'string') return res.status(400).json({ msg: 'Carian tidak sah.' });
  const query = (req.query.q || '').trim();
  if (query.length > 80) return res.status(400).json({ msg: 'Carian terlalu panjang.' });
  const filter = { clinic: req.params.clinicId };
  if (query) {
    const pattern = new RegExp(escapeRegex(query), 'i');
    filter.$or = [{ name: pattern }, { phone: pattern }, { medicalRecordNumber: pattern }];
  }
  const patients = await Patient.find(filter).select('_id medicalRecordNumber name phone').sort({ name: 1 }).limit(100).lean();
  return res.json({ patients });
};

const createPatient = async (req, res) => {
  try {
    const patient = await Patient.create({
      clinic: req.params.clinicId,
      medicalRecordNumber: makeMedicalRecordNumber(),
      ...cleanPatient(req.body),
      createdBy: req.user.id,
    });
    return res.status(201).json({ patient });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ msg: 'Rekod pesakit bertindih. Cuba lagi.' });
    throw error;
  }
};

const getPatient = async (req, res) => {
  const patient = await Patient.findOne(patientQuery(req.params.clinicId, req.params.patientId)).lean();
  if (!patient) return res.status(404).json({ msg: 'Pesakit tidak ditemui.' });
  const [chart, notes, payments] = await Promise.all([
    DentalChart.findOne({ clinic: req.params.clinicId, patient: patient._id }).lean(),
    ClinicalNote.find({ clinic: req.params.clinicId, patient: patient._id }).sort({ createdAt: -1 }).lean(),
    Payment.find({ clinic: req.params.clinicId, patient: patient._id }).sort({ createdAt: -1 }).lean(),
  ]);
  const paidCents = payments.reduce((total, payment) => total + payment.amountCents, 0);
  const paymentsForClient = payments.map(({ amountCents, ...payment }) => ({ ...payment, amount: amountCents / 100 }));
  return res.json({ patient, chart: chart || { teeth: [] }, notes, payments: paymentsForClient, paidTotal: paidCents / 100 });
};

const updateChart = async (req, res) => {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) return res.status(400).json({ msg: 'Carta gigi tidak sah.' });
  const patient = await Patient.exists(patientQuery(req.params.clinicId, req.params.patientId));
  if (!patient) return res.status(404).json({ msg: 'Pesakit tidak ditemui.' });
  const chart = await DentalChart.findOneAndUpdate(
    { clinic: req.params.clinicId, patient: req.params.patientId },
    { clinic: req.params.clinicId, patient: req.params.patientId, teeth: cleanDentalChart(req.body.teeth), updatedBy: req.user.id },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
  return res.json({ chart });
};

const createNote = async (req, res) => {
  const patient = await Patient.exists(patientQuery(req.params.clinicId, req.params.patientId));
  if (!patient) return res.status(404).json({ msg: 'Pesakit tidak ditemui.' });
  const note = await ClinicalNote.create({ clinic: req.params.clinicId, patient: req.params.patientId, ...cleanClinicalNote(req.body), createdBy: req.user.id });
  return res.status(201).json({ note });
};

const createPayment = async (req, res) => {
  const patient = await Patient.exists(patientQuery(req.params.clinicId, req.params.patientId));
  if (!patient) return res.status(404).json({ msg: 'Pesakit tidak ditemui.' });
  const payment = await Payment.create({ clinic: req.params.clinicId, patient: req.params.patientId, ...cleanPayment(req.body), receivedBy: req.user.id });
  return res.status(201).json({ payment });
};

export { createNote, createPayment, createPatient, getPatient, listPatients, updateChart };
