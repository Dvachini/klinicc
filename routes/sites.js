import express from 'express';

import { getSite, previewSite, saveSite, searchSites } from '../controllers/sites.js';
import { requireUser } from '../middlewares/auth.js';

const router = express.Router();

router.get('/search', searchSites);
router.use(requireUser);
router.get('/mine', getSite);
router.post('/preview', previewSite);
router.put('/:slug', saveSite);

export default router;
