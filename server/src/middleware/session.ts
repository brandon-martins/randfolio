import type { RequestHandler, Request, Response } from 'express';
import { parseCookie } from 'cookie';
import type { AuthService } from '../auth/service.js';
import { HttpError } from '../errors.js';
import type { UserRecord } from '../store/users.js';

/** The name of the cookie that holds the session token. */
export const SESSION_COOKIE = 'randfolio_session';

/** Reads the session token from the request's cookies, if there is one. */
export function readSessionToken(req: Request): string | undefined {
  const header = req.headers.cookie;
  return header ? parseCookie(header)[SESSION_COOKIE] : undefined;
}

/**
 * Cookie settings. HttpOnly keeps the token away from page scripts. SameSite=Lax stops other
 * sites sending it with a cross-site POST. Secure is on in production, where the site is HTTPS.
 */
function cookieOptions(secure: boolean) {
  return { httpOnly: true, sameSite: 'lax', secure, path: '/' } as const;
}

/** Puts the session token in an HttpOnly cookie that expires with the token. */
export function setSessionCookie(
  res: Response,
  session: { token: string; expiresAt: Date },
  secure: boolean,
): void {
  res.cookie(SESSION_COOKIE, session.token, {
    ...cookieOptions(secure),
    expires: session.expiresAt,
  });
}

/** Removes the session cookie. */
export function clearSessionCookie(res: Response, secure: boolean): void {
  res.clearCookie(SESSION_COOKIE, cookieOptions(secure));
}

/** Builds middleware that lets only signed-in users through and records who they are. */
export function createRequireUser(auth: AuthService): RequestHandler {
  return async (req, res, next) => {
    const user = await auth.authenticate(readSessionToken(req));
    if (!user) throw new HttpError(401, 'UNAUTHORIZED', 'Sign in to continue.');
    res.locals.user = user;
    next();
  };
}

/** Returns the user that `requireUser` found. Call it only in a route behind that middleware. */
export function currentUser(res: Response): UserRecord {
  const user = res.locals.user as UserRecord | undefined;
  if (!user) throw new Error('currentUser was called on a route without requireUser.');
  return user;
}
