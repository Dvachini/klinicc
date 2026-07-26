import express from 'express';

import { getSite, saveSite } from '../controllers/sites.js';
import { requireUser } from '../middlewares/auth.js';

const router = express.Router();

router.use(requireUser);
router.get('/mine', getSite);
router.put('/:slug', saveSite);

export default router;
