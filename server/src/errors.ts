/** Machine-readable error codes the API can return. */
export type ErrorCode =
  | 'BAD_REQUEST'
  | 'INVALID_JSON'
  | 'VALIDATION_FAILED'
  | 'UNAUTHORIZED'
  | 'INVALID_CREDENTIALS'
  | 'EMAIL_TAKEN'
  | 'LIMIT_REACHED'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'NOT_FOUND'
  | 'PAYLOAD_TOO_LARGE'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

/** One problem with one part of a request. */
export interface ErrorDetail {
  /** Dot-separated path to the offending field; empty when the whole body is wrong. */
  path: string;
  /** What is wrong, in plain English. */
  message: string;
}

/** The JSON body of every error response. */
export interface ErrorBody {
  /** The error itself. */
  error: {
    /** Stable code for programs to branch on. */
    code: ErrorCode;
    /** Safe, human-readable summary. Never holds internals such as stack traces. */
    message: string;
    /** Field-level problems, when there are any. */
    details?: ErrorDetail[];
  };
}

/** An error that carries the status and code to send to the client. */
export class HttpError extends Error {
  /** HTTP status to send. */
  readonly status: number;
  /** Stable code for the client. */
  readonly code: ErrorCode;
  /** Field-level problems, if any. */
  readonly details: ErrorDetail[] | undefined;

  /** Creates an error whose message is safe to show to the client. */
  constructor(status: number, code: ErrorCode, message: string, details?: ErrorDetail[]) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
