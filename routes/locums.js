import express from 'express';
import { applyLocum, searchLocums } from '../controllers/locums.js';
import { requireCsrf, requireUser } from '../middlewares/auth.js';
const router = express.Router();
router.get('/', searchLocums);
router.post('/:id/apply', requireUser, requireCsrf, applyLocum);
export default router;
