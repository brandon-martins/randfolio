import { Router } from 'express';
import { toPublicUser, type AuthService } from '../auth/service.js';
import { createRateLimiter, type RateLimitOptions } from '../middleware/rateLimit.js';
import {
  clearSessionCookie,
  createRequireUser,
  currentUser,
  readSessionToken,
  setSessionCookie,
} from '../middleware/session.js';
import { loginSchema, registrationSchema } from '../schemas.js';

/** What the auth routes need. */
export interface AuthRouterOptions {
  /** The sign-in operations. */
  auth: AuthService;
  /** True to mark the session cookie Secure. */
  secureCookies: boolean;
  /** Limit on creating guests. */
  guestLimit: RateLimitOptions;
  /** Limit on registering and on failed sign-ins. */
  credentialsLimit: RateLimitOptions;
}

/** Builds the routes under /api/auth: guest, register, login, logout and me. */
export function createAuthRouter(options: AuthRouterOptions): Router {
  const { auth, secureCookies } = options;
  const router = Router();
  const requireUser = createRequireUser(auth);
  // Only failed sign-ins count, so the limit slows guessing without locking real users out.
  const loginLimiter = createRateLimiter({
    ...options.credentialsLimit,
    skipSuccessfulRequests: true,
  });
  const registerLimiter = createRateLimiter(options.credentialsLimit);
  const guestLimiter = createRateLimiter(options.guestLimit);

  router.post('/guest', guestLimiter, async (_req, res) => {
    const session = await auth.startGuest();
    setSessionCookie(res, session, secureCookies);
    res.status(201).json({ user: session.user });
  });

  router.post('/register', registerLimiter, async (req, res) => {
    const credentials = registrationSchema.parse(req.body);
    // A signed-in guest is upgraded in place, so what they saved stays theirs.
    const current = await auth.authenticate(readSessionToken(req));
    const session = await auth.register(credentials, current);
    setSessionCookie(res, session, secureCookies);
    res.status(201).json({ user: session.user });
  });

  router.post('/login', loginLimiter, async (req, res) => {
    const credentials = loginSchema.parse(req.body);
    const session = await auth.login(credentials);
    setSessionCookie(res, session, secureCookies);
    res.json({ user: session.user });
  });

  router.post('/logout', (_req, res) => {
    clearSessionCookie(res, secureCookies);
    res.status(204).end();
  });

  router.get('/me', requireUser, (_req, res) => {
    res.json({ user: toPublicUser(currentUser(res)) });
  });

  return router;
}
