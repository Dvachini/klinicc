import express from 'express';

import { getSession, login, logout, register } from '../controllers/auth.js';
import { requireUser } from '../middlewares/auth.js';

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.get('/session', requireUser, getSession);
router.post('/logout', logout);

export default router;
