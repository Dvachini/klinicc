import express from 'express';

import { getUsers, updateUser } from '../controllers/admin.js';
import { requireAdmin, requireCsrf, requireUser } from '../middlewares/auth.js';

const router = express.Router();

router.use(requireUser, requireAdmin);
router.get('/users', getUsers);
router.patch('/users/:id', requireCsrf, updateUser);

export default router;
