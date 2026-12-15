import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { HttpError, type ErrorBody } from '../errors.js';
import type { Logger } from '../logger.js';

interface Reply {
  status: number;
  body: ErrorBody;
}

/** Errors from Express and body-parser carry a status and a type; nothing else is trusted. */
function clientErrorFrom(error: unknown): { status: number; type: string | undefined } | null {
  if (typeof error !== 'object' || error === null) return null;
  const { status, type } = error as { status?: unknown; type?: unknown };
  if (typeof status !== 'number' || status < 400 || status > 499) return null;
  return { status, type: typeof type === 'string' ? type : undefined };
}

/** Turns anything thrown into a status and a safe JSON body, logging only real failures. */
function toReply(error: unknown, logger: Logger): Reply {
  if (error instanceof HttpError) {
    const { code, message, details } = error;
    return {
      status: error.status,
      body: { error: { code, message, ...(details ? { details } : {}) } },
    };
  }
  if (error instanceof ZodError) {
    const details = error.issues.map((issue) => ({
      path: issue.path.map(String).join('.'),
      message: issue.message,
    }));
    return {
      status: 400,
      body: { error: { code: 'VALIDATION_FAILED', message: 'The request is not valid.', details } },
    };
  }
  const client = clientErrorFrom(error);
  if (client) {
    if (client.status === 413) {
      return {
        status: 413,
        body: { error: { code: 'PAYLOAD_TOO_LARGE', message: 'The request body is too large.' } },
      };
    }
    if (client.type === 'entity.parse.failed') {
      return {
        status: 400,
        body: { error: { code: 'INVALID_JSON', message: 'The request body is not valid JSON.' } },
      };
    }
    // A fixed message, so nothing from the underlying error is echoed back.
    return {
      status: client.status,
      body: { error: { code: 'BAD_REQUEST', message: 'The request could not be processed.' } },
    };
  }
  logger.error('Unhandled error while handling a request.', error);
  return {
    status: 500,
    body: { error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side.' } },
  };
}

/** Answers requests that no route matched with a JSON 404. */
export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new HttpError(404, 'NOT_FOUND', 'No such endpoint.'));
};

/** Builds the last middleware in the chain: every error becomes one JSON shape. */
export function createErrorHandler(logger: Logger): ErrorRequestHandler {
  return (error, _req, res, next) => {
    // Once headers are sent the default handler must close the connection.
    if (res.headersSent) {
      next(error);
      return;
    }
    const reply = toReply(error, logger);
    res.status(reply.status).json(reply.body);
  };
}
