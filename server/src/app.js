import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { query as defaultQuery } from './db/pool.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { createReadingsRouter } from './routes/readings.routes.js';
import { createReportsRouter } from './routes/reports.routes.js';

export function createApp({ query = defaultQuery, getToday } = {}) {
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
    res.json({ status: 'ok', service: 'sweety-api' });
  });

  app.use('/api/auth', createAuthRouter({ query }));
  app.use('/api/readings', createReadingsRouter({ query, getToday }));
  app.use('/api/reports', createReportsRouter({ query, getToday }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
