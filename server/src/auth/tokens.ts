import { jwtVerify, SignJWT } from 'jose';

/** Signs and checks the session token held in the cookie. */
export interface TokenService {
  /** Returns a signed token for the user that stops working at `expiresAt`. */
  issue: (userId: string, expiresAt: Date) => Promise<string>;
  /** Returns the user id in a genuine, unexpired token, or null for anything else. */
  verify: (token: string) => Promise<string | null>;
}

/** Who issued our tokens and who they are for; a token from elsewhere is refused. */
const ISSUER = 'randfolio';
const AUDIENCE = 'randfolio-api';

/** Options for the token service. */
export interface TokenServiceOptions {
  /** The signing secret, at least 32 characters. */
  secret: string;
  /** Supplies the current time; tests move it. */
  now?: () => Date;
}

/** Builds a token service that signs with HMAC-SHA256 and accepts nothing else. */
export function createTokenService(options: TokenServiceOptions): TokenService {
  const key = new TextEncoder().encode(options.secret);
  const now = options.now ?? (() => new Date());
  return {
    issue(userId, expiresAt) {
      return new SignJWT({})
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(userId)
        .setIssuer(ISSUER)
        .setAudience(AUDIENCE)
        .setIssuedAt(now())
        .setExpirationTime(expiresAt)
        .sign(key);
    },
    async verify(token) {
      try {
        const { payload } = await jwtVerify(token, key, {
          // Naming the algorithm stops an attacker choosing a weaker one, or "none".
          algorithms: ['HS256'],
          issuer: ISSUER,
          audience: AUDIENCE,
          requiredClaims: ['sub', 'exp'],
          currentDate: now(),
        });
        return typeof payload.sub === 'string' ? payload.sub : null;
      } catch {
        // Expired, tampered or malformed: all the same to the caller.
        return null;
      }
    },
  };
}
