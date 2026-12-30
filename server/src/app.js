import { existsSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { HttpError } from './errors.js';
import { authRoutes } from './routes/auth.js';
import { documentRoutes } from './routes/documents.js';

export function createApp({ db, clientDist } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', async (_req, res) => {
    await db.query('SELECT 1');
    res.json({ ok: true });
  });
  app.use('/api', authRoutes(db));
  app.use('/api', documentRoutes(db));
  app.use('/api', () => { throw new HttpError(404, 'Not found'); });

  if (clientDist && existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('/{*splat}', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    let status = err.status || err.statusCode || 500;
    let message = err.message;
    if (err instanceof multer.MulterError) {
      status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      message = err.code === 'LIMIT_FILE_SIZE' ? 'File is too large (max 5 MB)' : err.message;
    } else if (err.type === 'entity.too.large') {
      message = 'Request is too large';
    } else if (err.type === 'entity.parse.failed') {
      message = 'Malformed JSON body';
    }
    if (status >= 500) {
      console.error(err);
      message = 'Something went wrong on our side. Please try again.';
    }
    res.status(status).json({ error: message });
  });

  return app;
}
