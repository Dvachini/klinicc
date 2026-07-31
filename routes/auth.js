import express from 'express';
import { enableTotp, getSession, login, logout, register, setupTotp, verifyEmail, verifyLogin } from '../controllers/auth.js';
import { requireCsrf, requireUser } from '../middlewares/auth.js';
import { rateLimit } from '../middlewares/rate-limit.js';
const router=express.Router(); const strict=rateLimit({limit:5,windowMs:15*60*1000});
router.post('/register',strict,register); router.post('/verify-email',strict,verifyEmail); router.post('/login',strict,login); router.post('/verify-login',strict,verifyLogin);
router.get('/session',requireUser,getSession); router.post('/totp/setup',requireUser,requireCsrf,setupTotp); router.post('/totp/enable',requireUser,requireCsrf,enableTotp); router.post('/logout',requireUser,requireCsrf,logout);
export default router;
