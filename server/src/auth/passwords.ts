import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

/** The scrypt cost settings. Raising them makes every guess more expensive for an attacker. */
export interface ScryptParams {
  /** CPU and memory cost; a power of two. */
  N: number;
  /** Block size. */
  r: number;
  /** Parallelism. */
  p: number;
}

/**
 * About 64 MiB and under a second on a small server. This is one of the combinations OWASP lists
 * for scrypt (N=2^16, r=8, p=2). Hashes record their own settings, so this can rise later.
 */
export const DEFAULT_SCRYPT_PARAMS: ScryptParams = { N: 2 ** 16, r: 8, p: 2 };

/** Longest password the server will hash; bounds the work one request can cause. */
export const MAX_PASSWORD_LENGTH = 128;

const KEY_LENGTH = 32;
const SALT_LENGTH = 16;
const PREFIX = 'scrypt';

/** Turns passwords into salted hashes and checks a password against one. */
export interface PasswordHasher {
  /** Returns a self-describing hash string with a fresh random salt. */
  hash: (password: string) => Promise<string>;
  /** True when the password matches the hash. False for any malformed hash. */
  verify: (password: string, encoded: string) => Promise<boolean>;
}

function derive(password: string, salt: Buffer, params: ScryptParams): Promise<Buffer> {
  const options: ScryptOptions = {
    N: params.N,
    r: params.r,
    p: params.p,
    // Node refuses more memory than its default cap, which is below what N=2^16 needs.
    maxmem: 256 * params.N * params.r,
  };
  return new Promise((resolve, reject) => {
    // NFKC makes visually identical passwords hash the same on every device.
    scrypt(password.normalize('NFKC'), salt, KEY_LENGTH, options, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

function parseParams(n: string, r: string, p: string): ScryptParams | null {
  const params = { N: Number(n), r: Number(r), p: Number(p) };
  const isPowerOfTwo = Number.isInteger(Math.log2(params.N));
  // Bounds stop a corrupted record from asking for gigabytes of memory.
  const valid =
    isPowerOfTwo &&
    params.N >= 2 &&
    params.N <= 2 ** 20 &&
    Number.isInteger(params.r) &&
    params.r >= 1 &&
    params.r <= 16 &&
    Number.isInteger(params.p) &&
    params.p >= 1 &&
    params.p <= 16;
  return valid ? params : null;
}

/** Builds a password hasher that uses scrypt from Node's own crypto module. */
export function createPasswordHasher(params: ScryptParams = DEFAULT_SCRYPT_PARAMS): PasswordHasher {
  return {
    async hash(password) {
      const salt = randomBytes(SALT_LENGTH);
      const key = await derive(password, salt, params);
      const { N, r, p } = params;
      return [PREFIX, N, r, p, salt.toString('base64url'), key.toString('base64url')].join('$');
    },
    async verify(password, encoded) {
      const parts = encoded.split('$');
      if (parts.length !== 6 || parts[0] !== PREFIX) return false;
      const [, n, r, p, saltText, keyText] = parts as [
        string,
        string,
        string,
        string,
        string,
        string,
      ];
      const stored = parseParams(n, r, p);
      if (!stored) return false;
      const expected = Buffer.from(keyText, 'base64url');
      if (expected.length !== KEY_LENGTH) return false;
      const actual = await derive(password, Buffer.from(saltText, 'base64url'), stored);
      return timingSafeEqual(actual, expected);
    },
  };
}
