import path from 'node:path';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { isConnected, dbKind } from './db/index.js';
import { UPLOAD_DIR } from './middleware/upload.js';
import { errorHandler, notFound } from './middleware/error.js';
import authRoutes from './routes/auth.js';
import complaintRoutes from './routes/complaints.js';
import serviceRoutes from './routes/services.js';
import ratingRoutes from './routes/ratings.js';
import routingRoutes from './routes/routing.js';
import userRoutes from './routes/users.js';
import analyticsRoutes from './routes/analytics.js';
import notificationRoutes from './routes/notifications.js';
import aiRoutes from './routes/ai.js';
import { CATEGORIES, SEVERITIES, STATUSES, DEFAULT_SLA_HOURS } from './constants.js';
import { WARDS, MAP_CENTER, DEFAULT_DISTRICT, DEFAULT_STATE } from './cityData.js';

export function createApp({ clientDist } = {}) {
  const app = express();
  app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(',') || true }));
  app.use(express.json({ limit: '1mb' }));
  if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));
  app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }));

  app.get('/api/health', (_req, res) =>
    res.json({ ok: true, db: isConnected() ? 'connected' : 'disconnected', database: dbKind() }),
  );
  // Vocabulary the client renders (categories, statuses, wards) so it is defined once.
  app.get('/api/meta', (_req, res) =>
    res.json({
      categories: CATEGORIES,
      severities: SEVERITIES,
      statuses: STATUSES,
      slaHours: DEFAULT_SLA_HOURS,
      wards: WARDS,
      mapCenter: MAP_CENTER,
      district: DEFAULT_DISTRICT,
      state: DEFAULT_STATE,
    }),
  );
  app.use('/api/auth', authRoutes);
  app.use('/api/complaints', complaintRoutes);
  app.use('/api/services', serviceRoutes);
  app.use('/api/ratings', ratingRoutes);
  app.use('/api/routing-rules', routingRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/ai', aiRoutes);

  // Production: serve the built React app from the same server.
  if (clientDist) {
    app.use(express.static(clientDist));
    app.get(/^(?!\/api|\/uploads).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
