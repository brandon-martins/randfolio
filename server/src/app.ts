import express, { type Express } from 'express';
import helmet from 'helmet';
import { createPasswordHasher, type ScryptParams } from './auth/passwords.js';
import { createAuthService } from './auth/service.js';
import { createTokenService } from './auth/tokens.js';
import { consoleLogger, type Logger } from './logger.js';
import { createErrorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { requireJsonWrites } from './middleware/jsonWrites.js';
import {
  createRateLimiter,
  DEFAULT_API_RATE_LIMIT,
  type RateLimitOptions,
} from './middleware/rateLimit.js';
import { createAuthRouter } from './routes/auth.js';
import { createRecordRouter } from './routes/records.js';
import {
  MAX_PROPERTIES,
  MAX_SAVED_DEALS,
  propertyPatchSchema,
  propertySchema,
  savedDealPatchSchema,
  savedDealSchema,
} from './recordSchemas.js';
import { createRequireUser } from './middleware/session.js';
import { createHealthRouter } from './routes/health.js';
import type { Store } from './store/types.js';

/** Guests are cheap to make and fill the database, so they get a tight hourly limit. */
export const DEFAULT_GUEST_RATE_LIMIT: RateLimitOptions = { windowMs: 60 * 60 * 1000, limit: 20 };

/** Registrations and failed sign-ins per client; slows password guessing. */
export const DEFAULT_CREDENTIALS_RATE_LIMIT: RateLimitOptions = {
  windowMs: 15 * 60 * 1000,
  limit: 10,
};

/** Settings for sign-in. */
export interface AuthOptions {
  /** The secret that signs session tokens, at least 32 characters. */
  jwtSecret: string;
  /** True to mark the session cookie Secure. Set it in production. */
  secureCookies?: boolean;
  /** Overrides the scrypt cost; tests use a cheap one. */
  passwordParams?: ScryptParams;
  /** Supplies the current time; tests move it. */
  now?: () => Date;
  /** Overrides the limit on creating guests. */
  guestLimit?: RateLimitOptions;
  /** Overrides the limit on registering and failed sign-ins. */
  credentialsLimit?: RateLimitOptions;
}

/** What the app needs from its surroundings. */
export interface AppOptions {
  /** The data store to run on. */
  store: Store;
  /** Sign-in settings. */
  auth: AuthOptions;
  /** Overrides the default rate limit; tests use a tiny one. */
  rateLimit?: RateLimitOptions;
  /** Where unexpected failures are recorded. */
  logger?: Logger;
  /** Overrides how many deals and properties one user may keep; tests use small numbers. */
  limits?: { deals?: number; properties?: number };
  /**
   * How many proxies sit in front of the app, so the rate limits see the real client address and
   * not the proxy's. Leave it out when nothing is in front (a local run); use 1 on Vercel.
   */
  trustProxy?: number;
}

/** Largest JSON body accepted. A deal is a few hundred bytes, so this is already generous. */
export const MAX_BODY_SIZE = '100kb';

/** Builds the Express app without listening, so tests and the serverless entry can reuse it. */
export function createApp(options: AppOptions): Express {
  const logger = options.logger ?? consoleLogger;
  const { auth: authOptions } = options;
  const clock = authOptions.now ? { now: authOptions.now } : {};
  const auth = createAuthService({
    users: options.store.users,
    hasher: createPasswordHasher(authOptions.passwordParams),
    tokens: createTokenService({ secret: authOptions.jwtSecret, ...clock }),
    ...clock,
    onGuestUpgrade: async (userId) => {
      await Promise.all([
        options.store.deals.keepAllOwnedBy(userId),
        options.store.properties.keepAllOwnedBy(userId),
      ]);
    },
  });
  const requireUser = createRequireUser(auth);
  const app = express();

  if (options.trustProxy !== undefined) app.set('trust proxy', options.trustProxy);
  app.use(helmet());
  // The limiter runs before the body is read, so a flood is turned away cheaply.
  app.use('/api', createRateLimiter(options.rateLimit ?? DEFAULT_API_RATE_LIMIT));
  app.use('/api', (_req, res, next) => {
    // Responses are per user, so no cache may keep them.
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', requireJsonWrites);
  app.use(express.json({ limit: MAX_BODY_SIZE }));

  app.use('/api', createHealthRouter(options.store, logger));
  app.use(
    '/api/auth',
    createAuthRouter({
      auth,
      secureCookies: authOptions.secureCookies ?? false,
      guestLimit: authOptions.guestLimit ?? DEFAULT_GUEST_RATE_LIMIT,
      credentialsLimit: authOptions.credentialsLimit ?? DEFAULT_CREDENTIALS_RATE_LIMIT,
    }),
  );

  app.use(
    '/api/deals',
    createRecordRouter({
      repository: options.store.deals,
      requireUser,
      createSchema: savedDealSchema,
      changeSchema: savedDealPatchSchema,
      limit: options.limits?.deals ?? MAX_SAVED_DEALS,
      names: { singular: 'deal', plural: 'deals' },
    }),
  );
  app.use(
    '/api/properties',
    createRecordRouter({
      repository: options.store.properties,
      requireUser,
      createSchema: propertySchema,
      changeSchema: propertyPatchSchema,
      limit: options.limits?.properties ?? MAX_PROPERTIES,
      names: { singular: 'property', plural: 'properties' },
    }),
  );

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  return app;
}
