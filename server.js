import compression from 'compression';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { getPublicSite } from './controllers/sites.js';
import { serveImage } from './controllers/images.js';
import emrRouter from './routes/emr.js';
import opsRouter from './routes/ops.js';
import { appUrl, isAppHost } from './domain.js';
import adminRouter from './routes/admin.js';
import authRouter from './routes/auth.js';
import clinicsRouter from './routes/clinics.js';
import imagesRouter from './routes/images.js';
import locumsRouter from './routes/locums.js';
import sitesRouter from './routes/sites.js';
import { ensureBucket } from './storage.js';

const app = express();
const root = path.dirname(fileURLToPath(import.meta.url));
const port = process.env.PORT || 3000;

app.set('trust proxy', 1);
app.use(compression());
app.use((req, res, next) => {
  if (isAppHost(req.get('host'))) return next();
  if (req.path === '/api/sites/search' || req.path.startsWith('/media/')) return next();
  if (req.path.startsWith('/api/')) return res.status(404).json({ msg: 'Not found.' });
  if (['/login', '/dashboard'].some((route) => req.path === route || req.path.startsWith(`${route}/`))) return res.redirect(308, appUrl(req.originalUrl));
  return next();
});
app.use('/api', express.urlencoded({ extended: false, limit: '510kb' }));
app.use('/api', express.json({ limit: '510kb' }));
app.use('/api/auth', authRouter);
app.use('/api/clinics/:clinicId/emr', emrRouter);
app.use('/api/clinics/:clinicId/ops', opsRouter);
app.use('/api/clinics', clinicsRouter);
app.use('/api/locums', locumsRouter);
app.use('/api/admin', adminRouter);
app.use('/api/images', imagesRouter);
app.use('/api/sites', sitesRouter);
app.use('/api', (error, req, res, next) => {
  if (res.headersSent) return next(error);
  const requestedStatus = Number(error.status || error.statusCode);
  const clientError = requestedStatus >= 400 && requestedStatus < 500 || error instanceof SyntaxError || ['CastError', 'ValidationError'].includes(error.name);
  const status = clientError ? (requestedStatus >= 400 && requestedStatus < 500 ? requestedStatus : 400) : 500;
  const message = status === 413 ? 'Permintaan terlalu besar.' : status === 400 && error instanceof SyntaxError ? 'JSON tidak sah.' : error.message;
  return res.status(status).json({ msg: clientError ? message : 'Ralat pelayan.' });
});

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'blob:'],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      frameSrc: ["'self'", 'blob:'],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'self'"],
      upgradeInsecureRequests: [],
    },
  },
}));
app.use((req, res, next) => {
  res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  next();
});
app.use(express.static(path.join(root, 'dist')));
app.get('/media/:id', serveImage);
app.get('/:slug', (req, res, next) => isAppHost(req.get('host')) ? next() : getPublicSite(req, res, next));
app.get('*path', (req, res) => res.sendFile(path.join(root, 'dist', 'index.html')));

Promise.all([mongoose.connect(process.env.MONGODB_URI), ensureBucket()])
  .then(() => app.listen(port, () => console.log(`klini listening on ${port}`)))
  .catch((error) => {
    console.error('MongoDB connection failed:', error.message);
    process.exit(1);
  });
