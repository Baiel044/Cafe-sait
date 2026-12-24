import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { config as defaultConfig } from './config.js';
import { errorHandler } from './lib/errors.js';
import { publicRoutes } from './routes/public.js';
import { staffRoutes } from './routes/staff.js';
import { adminRoutes } from './routes/admin.js';
import { reportRoutes } from './routes/reports.js';
import { createTelegram } from './services/telegram.js';
import { prisma } from './db.js';

/** Express тиркемеси. bus — реалдуу убакыттагы окуялар (Socket.IO же тесттеги жалган bus). */
export function createApp({ bus = { emit() {} }, config = defaultConfig, telegram } = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', config.trustProxy);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '4mb' }));

  app.get('/health', async (req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true });
  });
  app.use(
    '/uploads',
    express.static(config.uploadDir, { maxAge: '7d', index: false, fallthrough: false }),
  );

  const api = express.Router();
  api.use(
    rateLimit({
      windowMs: 60_000,
      limit: config.rateLimit.apiPerMinute,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { error: 'too_many_requests' },
    }),
  );
  const deps = { bus, config, telegram: telegram || createTelegram(config.telegram) };
  api.use(publicRoutes(deps));
  api.use(staffRoutes(deps));
  api.use('/admin', adminRoutes(deps));
  api.use(reportRoutes(deps));
  api.use((req, res) => res.status(404).json({ error: 'not_found' }));
  app.use('/api/v1', api);

  app.use(errorHandler);
  return app;
}
