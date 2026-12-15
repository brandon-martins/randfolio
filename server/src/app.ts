import express, { type Express } from 'express';
import helmet from 'helmet';
import { consoleLogger, type Logger } from './logger.js';
import { createErrorHandler, notFoundHandler } from './middleware/errorHandler.js';
import {
  createRateLimiter,
  DEFAULT_API_RATE_LIMIT,
  type RateLimitOptions,
} from './middleware/rateLimit.js';
import { createHealthRouter } from './routes/health.js';
import type { Store } from './store/types.js';

/** What the app needs from its surroundings. */
export interface AppOptions {
  /** The data store to run on. */
  store: Store;
  /** Overrides the default rate limit; tests use a tiny one. */
  rateLimit?: RateLimitOptions;
  /** Where unexpected failures are recorded. */
  logger?: Logger;
}

/** Largest JSON body accepted. A deal is a few hundred bytes, so this is already generous. */
export const MAX_BODY_SIZE = '100kb';

/** Builds the Express app without listening, so tests and the serverless entry can reuse it. */
export function createApp(options: AppOptions): Express {
  const logger = options.logger ?? consoleLogger;
  const app = express();

  app.use(helmet());
  // The limiter runs before the body is read, so a flood is turned away cheaply.
  app.use('/api', createRateLimiter(options.rateLimit ?? DEFAULT_API_RATE_LIMIT));
  app.use('/api', (_req, res, next) => {
    // Responses are per user, so no cache may keep them.
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use(express.json({ limit: MAX_BODY_SIZE }));

  app.use('/api', createHealthRouter(options.store, logger));

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  return app;
}
