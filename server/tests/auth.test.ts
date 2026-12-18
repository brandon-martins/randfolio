import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { GUEST_LIFETIME_MS, SESSION_LIFETIME_MS } from '../src/auth/service.js';
import { createTokenService } from '../src/auth/tokens.js';
import { SESSION_COOKIE } from '../src/middleware/session.js';
import { buildTestApp, TEST_SECRET, type TestAppOptions } from './support/app.js';

// The cookie jar in these tests runs on the real clock and drops a cookie once its Expires date
// has passed, so the fake clock must start at the real time. A fixed date goes stale and breaks
// the tests. Whole seconds, because a cookie's Expires date has no milliseconds.
const START = new Date(Math.floor(Date.now() / 1000) * 1000);
const PASSWORD = 'a long enough password';

function setup(options: TestAppOptions = {}) {
  let now = START;
  const built = buildTestApp({
    ...options,
    auth: { now: () => now, ...options.auth },
  });
  return {
    ...built,
    agent: () => request.agent(built.app),
    advance: (ms: number) => {
      now = new Date(now.getTime() + ms);
    },
  };
}

type Agent = ReturnType<ReturnType<typeof setup>['agent']>;
const registerAs = (agent: Agent, email = 'ann@example.com', password = PASSWORD) =>
  agent.post('/api/auth/register').send({ email, password });
const cookieOf = (res: request.Response) =>
  ([] as string[]).concat(res.headers['set-cookie'] ?? []).join('; ');

describe('POST /api/auth/guest', () => {
  it('creates a guest that expires in 24 hours and signs it in', async () => {
    const { agent } = setup();
    const a = agent();
    const res = await a.post('/api/auth/guest').send({});
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      email: null,
      isGuest: true,
      expiresAt: new Date(START.getTime() + GUEST_LIFETIME_MS).toISOString(),
    });
    const me = await a.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.id).toBe(res.body.user.id);
  });

  it('sets an HttpOnly, SameSite=Lax cookie that ends with the guest', async () => {
    const res = await setup().agent().post('/api/auth/guest').send({});
    const cookie = cookieOf(res);
    expect(cookie).toContain(`${SESSION_COOKIE}=`);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Path=/');
    expect(cookie).not.toContain('Secure');
    const expires = new Date(/Expires=([^;]+)/.exec(cookie)?.[1] ?? '');
    expect(expires.getTime()).toBe(START.getTime() + GUEST_LIFETIME_MS);
  });

  it('stops working after 24 hours', async () => {
    const { agent, advance } = setup();
    const a = agent();
    await a.post('/api/auth/guest').send({});
    advance(GUEST_LIFETIME_MS - 1000);
    expect((await a.get('/api/auth/me')).status).toBe(200);
    advance(2000);
    const res = await a.get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('is limited per client', async () => {
    const { agent } = setup({ auth: { guestLimit: { windowMs: 60_000, limit: 2 } } });
    const a = agent();
    expect((await a.post('/api/auth/guest').send({})).status).toBe(201);
    expect((await a.post('/api/auth/guest').send({})).status).toBe(201);
    const res = await a.post('/api/auth/guest').send({});
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });
});

describe('POST /api/auth/register', () => {
  it('creates an account with a lower-case email and signs it in for a week', async () => {
    const { agent } = setup();
    const a = agent();
    const res = await registerAs(a, '  Ann@Example.COM ');
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      email: 'ann@example.com',
      isGuest: false,
      expiresAt: null,
    });
    const expires = new Date(/Expires=([^;]+)/.exec(cookieOf(res))?.[1] ?? '');
    expect(expires.getTime()).toBe(START.getTime() + SESSION_LIFETIME_MS);
    expect((await a.get('/api/auth/me')).body.user.email).toBe('ann@example.com');
  });

  it('upgrades a signed-in guest, keeping its id, and the account outlives 24 hours', async () => {
    const { agent, advance } = setup();
    const a = agent();
    const guest = (await a.post('/api/auth/guest').send({})).body.user;
    advance(60 * 60 * 1000);
    const res = await registerAs(a);
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ id: guest.id, isGuest: false, expiresAt: null });
    advance(GUEST_LIFETIME_MS * 2);
    const me = await a.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.id).toBe(guest.id);
  });

  it('creates a separate account when the guest session has expired', async () => {
    const { agent, advance } = setup();
    const a = agent();
    const guest = (await a.post('/api/auth/guest').send({})).body.user;
    advance(GUEST_LIFETIME_MS + 1000);
    const res = await registerAs(a);
    expect(res.status).toBe(201);
    expect(res.body.user.id).not.toBe(guest.id);
  });

  it('refuses an email that is taken, ignoring case', async () => {
    const { agent } = setup();
    await registerAs(agent());
    const res = await registerAs(agent(), 'ANN@example.com');
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('leaves a guest a guest when the email is taken', async () => {
    const { agent } = setup();
    await registerAs(agent());
    const a = agent();
    await a.post('/api/auth/guest').send({});
    expect((await registerAs(a)).status).toBe(409);
    expect((await a.get('/api/auth/me')).body.user.isGuest).toBe(true);
  });

  it.each([
    ['a short password', { email: 'ann@example.com', password: 'short' }, 'password'],
    ['an invalid email', { email: 'not-an-email', password: PASSWORD }, 'email'],
    ['a missing password', { email: 'ann@example.com' }, 'password'],
    ['an overlong password', { email: 'ann@example.com', password: 'x'.repeat(129) }, 'password'],
    ['a non-text email', { email: 42, password: PASSWORD }, 'email'],
  ])('rejects %s with the field named', async (_name, body, field) => {
    const res = await setup().agent().post('/api/auth/register').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.details.map((d: { path: string }) => d.path)).toContain(field);
  });

  it.each(['isGuest', 'id', 'expiresAt', 'passwordHash'])(
    'rejects a body that sets %s itself',
    async (field) => {
      const body = { email: 'ann@example.com', password: PASSWORD, [field]: 'x' };
      const res = await setup().agent().post('/api/auth/register').send(body);
      expect(res.status).toBe(400);
    },
  );

  it('stores a hash, not the password, and never sends either back', async () => {
    const { agent, store } = setup();
    const res = await registerAs(agent());
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|scrypt|a long enough/);
    const stored = await store.users.findByEmail('ann@example.com');
    expect(stored?.passwordHash).toMatch(/^scrypt\$/);
    expect(stored?.passwordHash).not.toContain(PASSWORD);
  });
});

describe('POST /api/auth/login', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(async () => {
    ctx = setup();
    await registerAs(ctx.agent());
  });

  it('signs in with the right password, ignoring email case', async () => {
    const a = ctx.agent();
    const res = await a
      .post('/api/auth/login')
      .send({ email: 'ANN@example.com', password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('ann@example.com');
    expect((await a.get('/api/auth/me')).status).toBe(200);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await ctx
      .agent()
      .post('/api/auth/login')
      .send({ email: 'ann@example.com', password: 'wrong password here' });
    const unknown = await ctx
      .agent()
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: PASSWORD });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(cookieOf(wrong)).toBe('');
  });

  it('does not accept a guest id or a query operator in place of an email', async () => {
    const res = await ctx
      .agent()
      .post('/api/auth/login')
      .send({ email: { $ne: '' }, password: PASSWORD });
    expect(res.status).toBe(400);
  });

  it('counts only failed attempts toward the limit', async () => {
    const limited = setup({ auth: { credentialsLimit: { windowMs: 60_000, limit: 2 } } });
    await registerAs(limited.agent());
    const a = limited.agent();
    const good = { email: 'ann@example.com', password: PASSWORD };
    const bad = { email: 'ann@example.com', password: 'wrong password here' };
    for (let i = 0; i < 4; i += 1) {
      expect((await a.post('/api/auth/login').send(good)).status).toBe(200);
    }
    expect((await a.post('/api/auth/login').send(bad)).status).toBe(401);
    expect((await a.post('/api/auth/login').send(bad)).status).toBe(401);
    const blocked = await a.post('/api/auth/login').send(good);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
  });
});

describe('POST /api/auth/logout and GET /api/auth/me', () => {
  it('logout clears the cookie and ends the session', async () => {
    const { agent } = setup();
    const a = agent();
    await registerAs(a);
    const res = await a.post('/api/auth/logout').send({});
    expect(res.status).toBe(204);
    expect(cookieOf(res)).toMatch(new RegExp(`${SESSION_COOKIE}=;`));
    expect((await a.get('/api/auth/me')).status).toBe(401);
  });

  it('me needs a session', async () => {
    const res = await request(setup().app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('me refuses a tampered cookie', async () => {
    const res = await request(setup().app)
      .get('/api/auth/me')
      .set('Cookie', `${SESSION_COOKIE}=abc.def.ghi`);
    expect(res.status).toBe(401);
  });

  it('me refuses a valid token for a user that does not exist', async () => {
    const tokens = createTokenService({ secret: TEST_SECRET, now: () => START });
    const token = await tokens.issue('no-such-user', new Date(START.getTime() + 60_000));
    const res = await request(setup().app)
      .get('/api/auth/me')
      .set('Cookie', `${SESSION_COOKIE}=${token}`);
    expect(res.status).toBe(401);
  });

  it('me refuses an expired guest even when its token has not expired', async () => {
    const { app, store } = setup();
    // The database may keep an expired guest for up to a minute, and the token could outlast it.
    const guest = await store.users.createGuest(new Date(START.getTime() - 1000).toISOString());
    const tokens = createTokenService({ secret: TEST_SECRET, now: () => START });
    const token = await tokens.issue(guest.id, new Date(START.getTime() + SESSION_LIFETIME_MS));
    const res = await request(app).get('/api/auth/me').set('Cookie', `${SESSION_COOKIE}=${token}`);
    expect(res.status).toBe(401);
  });

  it('me refuses a token signed with another secret', async () => {
    const { app, store } = setup();
    const guest = await store.users.createGuest(new Date(START.getTime() + 60_000).toISOString());
    const forged = createTokenService({ secret: 'z'.repeat(40), now: () => START });
    const token = await forged.issue(guest.id, new Date(START.getTime() + 60_000));
    const res = await request(app).get('/api/auth/me').set('Cookie', `${SESSION_COOKIE}=${token}`);
    expect(res.status).toBe(401);
  });
});

describe('cookie and request rules', () => {
  it('marks the cookie Secure when asked', async () => {
    const res = await setup({ auth: { secureCookies: true } })
      .agent()
      .post('/api/auth/guest')
      .send({});
    expect(cookieOf(res)).toContain('Secure');
  });

  it('refuses a write that is not sent as JSON, so a cross-site form cannot act', async () => {
    const { app } = setup();
    const form = await request(app).post('/api/auth/guest').type('form').send({ a: '1' });
    expect(form.status).toBe(415);
    expect(form.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
    const bare = await request(app).post('/api/auth/logout');
    expect(bare.status).toBe(415);
    expect(await request(app).get('/api/health')).toHaveProperty('status', 200);
  });
});
