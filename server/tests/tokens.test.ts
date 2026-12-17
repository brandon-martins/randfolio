import { SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { createTokenService } from '../src/auth/tokens.js';
import { TEST_SECRET } from './support/app.js';

const start = new Date('2026-12-14T10:00:00.000Z');
const later = (ms: number) => new Date(start.getTime() + ms);
const key = (secret: string) => new TextEncoder().encode(secret);

describe('token service', () => {
  it('returns the user id from a fresh token', async () => {
    const tokens = createTokenService({ secret: TEST_SECRET, now: () => start });
    const token = await tokens.issue('user-1', later(60_000));
    expect(await tokens.verify(token)).toBe('user-1');
  });

  it('refuses a token once it has expired', async () => {
    let now = start;
    const tokens = createTokenService({ secret: TEST_SECRET, now: () => now });
    const token = await tokens.issue('user-1', later(60_000));
    now = later(61_000);
    expect(await tokens.verify(token)).toBeNull();
  });

  it('refuses a token signed with another secret', async () => {
    const other = createTokenService({ secret: 'x'.repeat(40), now: () => start });
    const mine = createTokenService({ secret: TEST_SECRET, now: () => start });
    expect(await mine.verify(await other.issue('user-1', later(60_000)))).toBeNull();
  });

  it('refuses a token whose payload was changed', async () => {
    const tokens = createTokenService({ secret: TEST_SECRET, now: () => start });
    const [header, , signature] = (await tokens.issue('user-1', later(60_000))).split('.');
    const forged = Buffer.from(JSON.stringify({ sub: 'admin', exp: 9_999_999_999 })).toString(
      'base64url',
    );
    expect(await tokens.verify(`${header}.${forged}.${signature}`)).toBeNull();
  });

  it('refuses an unsigned token (alg none)', async () => {
    const tokens = createTokenService({ secret: TEST_SECRET, now: () => start });
    const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const unsigned = `${part({ alg: 'none', typ: 'JWT' })}.${part({
      sub: 'user-1',
      iss: 'randfolio',
      aud: 'randfolio-api',
      exp: 9_999_999_999,
    })}.`;
    expect(await tokens.verify(unsigned)).toBeNull();
  });

  it('refuses a token that uses a different algorithm', async () => {
    const tokens = createTokenService({ secret: TEST_SECRET, now: () => start });
    const other = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS512' })
      .setSubject('user-1')
      .setIssuer('randfolio')
      .setAudience('randfolio-api')
      .setExpirationTime(later(60_000))
      .sign(key(TEST_SECRET));
    expect(await tokens.verify(other)).toBeNull();
  });

  it('refuses a token meant for someone else', async () => {
    const tokens = createTokenService({ secret: TEST_SECRET, now: () => start });
    const wrongAudience = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('user-1')
      .setIssuer('randfolio')
      .setAudience('another-app')
      .setExpirationTime(later(60_000))
      .sign(key(TEST_SECRET));
    expect(await tokens.verify(wrongAudience)).toBeNull();
  });

  it('refuses garbage', async () => {
    const tokens = createTokenService({ secret: TEST_SECRET });
    for (const junk of ['', 'abc', 'a.b.c', '....']) expect(await tokens.verify(junk)).toBeNull();
  });
});
