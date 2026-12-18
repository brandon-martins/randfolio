import { randomBytes } from 'node:crypto';
import { HttpError } from '../errors.js';
import { DuplicateEmailError, type UserRecord, type UserRepository } from '../store/users.js';
import type { PasswordHasher } from './passwords.js';
import type { TokenService } from './tokens.js';

/** How long a guest and its data live: the spec's 24 hours. */
export const GUEST_LIFETIME_MS = 24 * 60 * 60 * 1000;

/** How long a registered user stays signed in. */
export const SESSION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

/** The part of a user that is safe to send to the browser. */
export interface PublicUser {
  /** The user's id. */
  id: string;
  /** The email address; null for a guest. */
  email: string | null;
  /** True for a temporary guest. */
  isGuest: boolean;
  /** When a guest's data is deleted, as an ISO 8601 string; null for an account. */
  expiresAt: string | null;
}

/** A signed-in user and the token that proves it. */
export interface Session {
  /** Who is signed in. */
  user: PublicUser;
  /** The signed token for the cookie. */
  token: string;
  /** When the token, and so the cookie, stops working. */
  expiresAt: Date;
}

/** An email and password, already checked for shape. */
export interface Credentials {
  /** The email address. */
  email: string;
  /** The password. */
  password: string;
}

/** Strips a user down to the fields the browser may see. */
export function toPublicUser(user: UserRecord): PublicUser {
  return { id: user.id, email: user.email, isGuest: user.isGuest, expiresAt: user.expiresAt };
}

/** The sign-in operations. Routes call these and add nothing of their own. */
export interface AuthService {
  /** Creates a temporary guest and signs it in. */
  startGuest: () => Promise<Session>;
  /** Registers an account, or upgrades the current guest so its data is kept, and signs in. */
  register: (credentials: Credentials, current: UserRecord | null) => Promise<Session>;
  /** Signs in an existing account, or throws one error whatever the reason for failing. */
  login: (credentials: Credentials) => Promise<Session>;
  /** Returns the live user a token belongs to, or null. */
  authenticate: (token: string | undefined) => Promise<UserRecord | null>;
}

/** What the auth service is built from. */
export interface AuthServiceOptions {
  /** Where users are kept. */
  users: UserRepository;
  /** Hashes and checks passwords. */
  hasher: PasswordHasher;
  /** Signs and checks tokens. */
  tokens: TokenService;
  /** Supplies the current time; tests move it. */
  now?: () => Date;
  /**
   * Called with a guest's id just before the guest becomes an account, to make everything the
   * guest owns permanent. It must be safe to call twice.
   */
  onGuestUpgrade?: (userId: string) => Promise<void>;
}

/** Builds the auth service. */
export function createAuthService(options: AuthServiceOptions): AuthService {
  const { users, hasher, tokens } = options;
  const now = options.now ?? (() => new Date());
  let dummyHash: Promise<string> | undefined;

  // A guest's token ends when the guest does; an account's lasts a week.
  async function sessionFor(user: UserRecord): Promise<Session> {
    const expiresAt = user.expiresAt
      ? new Date(user.expiresAt)
      : new Date(now().getTime() + SESSION_LIFETIME_MS);
    return { user: toPublicUser(user), token: await tokens.issue(user.id, expiresAt), expiresAt };
  }

  function emailTaken(): HttpError {
    return new HttpError(409, 'EMAIL_TAKEN', 'That email address is already registered.');
  }

  return {
    async startGuest() {
      const expiresAt = new Date(now().getTime() + GUEST_LIFETIME_MS).toISOString();
      return sessionFor(await users.createGuest(expiresAt));
    },

    async register(credentials, current) {
      const account = {
        email: credentials.email,
        passwordHash: await hasher.hash(credentials.password),
      };
      try {
        let upgraded: UserRecord | null = null;
        if (current?.isGuest) {
          // Checked first so a refused registration leaves the guest's records expiring.
          if (await users.findByEmail(credentials.email)) throw emailTaken();
          await options.onGuestUpgrade?.(current.id);
          upgraded = await users.convertGuest(current.id, account);
        }
        return sessionFor(upgraded ?? (await users.createAccount(account)));
      } catch (error) {
        if (error instanceof DuplicateEmailError) throw emailTaken();
        throw error;
      }
    },

    async login(credentials) {
      const user = await users.findByEmail(credentials.email);
      // An unknown email still costs one hash, so response time does not reveal who has an account.
      dummyHash ??= hasher.hash(randomBytes(16).toString('hex'));
      const hash = user?.passwordHash ?? (await dummyHash);
      const matches = await hasher.verify(credentials.password, hash);
      if (!user || !matches) {
        throw new HttpError(401, 'INVALID_CREDENTIALS', 'The email or password is incorrect.');
      }
      return sessionFor(user);
    },

    async authenticate(token) {
      if (!token) return null;
      const id = await tokens.verify(token);
      if (!id) return null;
      const user = await users.findById(id);
      if (!user) return null;
      // The database may not have swept an expired guest yet, so the date is checked here.
      if (user.expiresAt && Date.parse(user.expiresAt) <= now().getTime()) return null;
      return user;
    },
  };
}
