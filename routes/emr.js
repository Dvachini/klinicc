import express from 'express';

import { createNote, createPayment, createPatient, getPatient, listPatients, updateChart } from '../controllers/emr.js';
import { requireCsrf, requireUser } from '../middlewares/auth.js';
import { requireClinicMember } from '../middlewares/clinic.js';

const router = express.Router({ mergeParams: true });
router.use(requireUser, requireClinicMember);
router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.get('/patients', listPatients);
router.post('/patients', requireCsrf, createPatient);
router.get('/patients/:patientId', getPatient);
router.put('/patients/:patientId/chart', requireCsrf, updateChart);
router.post('/patients/:patientId/notes', requireCsrf, createNote);
router.post('/patients/:patientId/payments', requireCsrf, createPayment);
router.use((req, res) => res.status(404).json({ msg: 'Laluan EMR tidak ditemui.' }));

export default router;
