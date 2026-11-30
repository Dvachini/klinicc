import express from 'express';

import { createReplyDraft, getContext, listDrafts, listRuns, runFirstVisit, runRecall, updateContext, updateDraft } from '../controllers/ops.js';
import { requireCsrf, requireUser } from '../middlewares/auth.js';
import { requireClinicManager, requireClinicMember } from '../middlewares/clinic.js';

const router = express.Router({ mergeParams: true });
router.use(requireUser, requireClinicMember);
router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.get('/context', getContext);
router.put('/context', requireClinicManager, requireCsrf, updateContext);
router.get('/drafts', listDrafts);
router.post('/drafts/reply', requireCsrf, createReplyDraft);
router.patch('/drafts/:draftId', requireCsrf, updateDraft);
router.post('/runs/recall', requireCsrf, runRecall);
router.post('/runs/first-visit', requireCsrf, runFirstVisit);
router.get('/runs', listRuns);
router.use((req, res) => res.status(404).json({ msg: 'Laluan AI Ops tidak ditemui.' }));

export default router;
