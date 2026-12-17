import type { RequestHandler } from 'express';
import { HttpError } from '../errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Requires `Content-Type: application/json` on every request that changes something. A web page
 * on another site cannot send that header without a CORS preflight, which this server never
 * approves, so a forged form or image cannot act with a visitor's cookie. Clients with no body
 * must still send the header.
 */
export const requireJsonWrites: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }
  const type = req.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  if (type !== 'application/json') {
    next(
      new HttpError(
        415,
        'UNSUPPORTED_MEDIA_TYPE',
        'Send changes with the header Content-Type: application/json.',
      ),
    );
    return;
  }
  next();
};
