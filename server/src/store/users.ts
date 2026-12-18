/** A user: either a temporary guest or a registered account. */
export interface UserRecord {
  /** Unique identifier, assigned on creation. */
  id: string;
  /** Lower-case email; null for a guest. */
  email: string | null;
  /** Salted password hash; null for a guest. Never leaves the server. */
  passwordHash: string | null;
  /** True until the guest registers. */
  isGuest: boolean;
  /** When a guest and their data are deleted, as an ISO 8601 string; null for an account. */
  expiresAt: string | null;
  /** When the user was created, as an ISO 8601 string. */
  createdAt: string;
  /** When the user last changed, as an ISO 8601 string. */
  updatedAt: string;
}

/** What turns a guest, or nobody, into a registered account. */
export interface NewAccount {
  /** The email address; stored in lower case. */
  email: string;
  /** The hash from the password hasher, never the password. */
  passwordHash: string;
}

/** Thrown when an email address already belongs to an account. */
export class DuplicateEmailError extends Error {
  /** Creates the error. */
  constructor() {
    super('That email address is already registered.');
    this.name = 'DuplicateEmailError';
  }
}

/** Puts an email in the one form used for storing and looking it up. */
export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Storage for users. A guest past its `expiresAt` may still be returned until the database
 * removes it (MongoDB's expiry sweep runs about once a minute), so callers must check the date.
 */
export interface UserRepository {
  /** Creates a guest that expires at the given time. */
  createGuest: (expiresAt: string) => Promise<UserRecord>;
  /** Creates a registered account, or rejects with DuplicateEmailError. */
  createAccount: (account: NewAccount) => Promise<UserRecord>;
  /** Returns the user with this id, or null for an unknown or malformed id. */
  findById: (id: string) => Promise<UserRecord | null>;
  /** Returns the account with this email, ignoring case, or null. */
  findByEmail: (email: string) => Promise<UserRecord | null>;
  /**
   * Turns a guest into an account and keeps its id, so its data stays. Returns null when the id
   * is unknown or not a guest, and rejects with DuplicateEmailError when the email is taken.
   */
  convertGuest: (id: string, account: NewAccount) => Promise<UserRecord | null>;
}
