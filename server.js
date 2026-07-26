import compression from 'compression';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { getPublicSite } from './controllers/sites.js';
import adminRouter from './routes/admin.js';
import authRouter from './routes/auth.js';
import sitesRouter from './routes/sites.js';

const app = express();
const root = path.dirname(fileURLToPath(import.meta.url));
const port = process.env.PORT || 3000;

app.use(compression());
app.use('/api', express.json({ limit: '510kb' }));
app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter);
app.use('/api/sites', sitesRouter);

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.static(path.join(root, 'dist')));
app.get('/:slug', getPublicSite);
app.get('*path', (req, res) => res.sendFile(path.join(root, 'dist', 'index.html')));

mongoose.connect(process.env.MONGODB_URI)
  .then(() => app.listen(port, () => console.log(`klini listening on ${port}`)))
  .catch((error) => {
    console.error('MongoDB connection failed:', error.message);
    process.exit(1);
  });
