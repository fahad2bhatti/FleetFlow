import 'reflect-metadata';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { env } from './infra/config/env';
import { apiRouter } from './routes';
import { errorHandler, notFound } from './infra/middleware/errorHandler';
import { openApiDoc } from './infra/docs/swagger';

/** Builds the Express app (no listen here, so tests can import it). */
export function createApp() {
  const app = express();

  app.set('trust proxy', 1); // correct client IP behind Render / Vercel proxies
  // CSP is off because this server only returns JSON (and Swagger UI needs inline styles)
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: env.clientUrl.split(',').map((s) => s.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  if (!env.isTest) app.use(morgan('dev'));

  // API docs
  app.get('/docs.json', (_req, res) => res.json(openApiDoc));
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiDoc, { customSiteTitle: 'FleetFlow API' }));

  // Same routes under /api/... and at the root (course asks for GET /ping, POST /register, POST /login)
  app.use('/api', apiRouter);
  app.use('/', apiRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
