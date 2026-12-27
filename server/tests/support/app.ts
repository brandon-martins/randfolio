import type { Express } from 'express';
import { createApp, type AuthOptions } from '../../src/app.js';
import { silentLogger, type Logger } from '../../src/logger.js';
import type { RateLimitOptions } from '../../src/middleware/rateLimit.js';
import { createMemoryStore } from '../../src/store/memory.js';
import type { Store } from '../../src/store/types.js';

/** A secret that is long enough and obviously not real. */
export const TEST_SECRET = 'test-secret-test-secret-test-secret-0123456789';

/** Hashing at the real cost would make every test take seconds. */
export const CHEAP_SCRYPT = { N: 16, r: 8, p: 1 };

/** What a test may change about the app it builds. */
export interface TestAppOptions {
  /** The store; a fresh in-memory one by default. */
  store?: Store;
  /** Changes to the sign-in settings. */
  auth?: Partial<AuthOptions>;
  /** A global rate limit. */
  rateLimit?: RateLimitOptions;
  /** Where failures go; silent by default. */
  logger?: Logger;
  /** The clock for sign-in and for the default store, so a test can move both together. */
  now?: () => Date;
  /** Smaller caps on deals and properties. */
  limits?: { deals?: number; properties?: number };
  /** How many proxies are in front of the app. */
  trustProxy?: number;
}

/** Builds the real app on an in-memory store with cheap hashing. */
export function buildTestApp(options: TestAppOptions = {}): { app: Express; store: Store } {
  const store = options.store ?? createMemoryStore(options.now ? { now: options.now } : {});
  const app = createApp({
    store,
    logger: options.logger ?? silentLogger,
    ...(options.rateLimit ? { rateLimit: options.rateLimit } : {}),
    ...(options.limits ? { limits: options.limits } : {}),
    ...(options.trustProxy !== undefined ? { trustProxy: options.trustProxy } : {}),
    auth: {
      jwtSecret: TEST_SECRET,
      passwordParams: CHEAP_SCRYPT,
      ...(options.now ? { now: options.now } : {}),
      ...options.auth,
    },
  });
  return { app, store };
}
