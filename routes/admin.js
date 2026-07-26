import express from 'express';

import { getUsers, updateUser } from '../controllers/admin.js';
import { requireAdmin, requireUser } from '../middlewares/auth.js';

const router = express.Router();

router.use(requireUser, requireAdmin);
router.get('/users', getUsers);
router.patch('/users/:id', updateUser);

export default router;
