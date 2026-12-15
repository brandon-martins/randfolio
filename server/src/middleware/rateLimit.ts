import type { RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { HttpError } from '../errors.js';

/** How many requests one client may make in a window. */
export interface RateLimitOptions {
  /** Window length in milliseconds. */
  windowMs: number;
  /** Requests allowed per client in the window. */
  limit: number;
}

/** The limit for the whole API: generous for people, tight for scripts. */
export const DEFAULT_API_RATE_LIMIT: RateLimitOptions = { windowMs: 15 * 60 * 1000, limit: 300 };

/**
 * Builds a per-client limiter that answers with the standard error shape. Counts are kept in this
 * process, so on serverless hosting each instance counts separately; treat it as a brake on
 * abuse, not an exact quota.
 */
export function createRateLimiter(options: RateLimitOptions): RequestHandler {
  return rateLimit({
    windowMs: options.windowMs,
    limit: options.limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(new HttpError(429, 'RATE_LIMITED', 'Too many requests. Try again later.'));
    },
  });
}
