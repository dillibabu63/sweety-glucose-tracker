import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { query as defaultQuery } from './db/pool.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { createDoctorRouter } from './routes/doctor.routes.js';
import { createReadingsRouter } from './routes/readings.routes.js';
import { createReportsRouter } from './routes/reports.routes.js';
import { createReportCache } from './services/reportCache.js';

export function createApp({
  query = defaultQuery,
  getToday,
  reportCache = createReportCache(),
} = {}) {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.clientOrigin.split(',').map((origin) => origin.trim()),
      credentials: true,
    })
  );
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'sweety-api', cacheEnabled: Boolean(reportCache?.enabled) });
  });

  app.use('/api/auth', createAuthRouter({ query }));
  app.use('/api/readings', createReadingsRouter({ query, getToday, reportCache }));
  app.use('/api/reports', createReportsRouter({ query, getToday, reportCache }));
  app.use('/api/doctor', createDoctorRouter({ query, getToday, reportCache }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
