import { DEFAULT_ASSUMPTIONS } from '@randfolio/core';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { GUEST_LIFETIME_MS } from '../src/auth/service.js';
import { buildTestApp } from './support/app.js';

// Real time, in whole seconds: the cookie jar runs on the real clock (see auth.test.ts).
const START = new Date(Math.floor(Date.now() / 1000) * 1000);
const PASSWORD = 'a long enough password';
const DAY = 24 * 60 * 60 * 1000;

const validDeal = {
  name: 'Sea Point flat',
  inputs: {
    purchasePrice: 1_500_000,
    deposit: 150_000,
    interestRate: 10.75,
    termYears: 20,
    monthlyRent: 12_000,
    monthlyCosts: 2_500,
    otherBuyingCosts: 0,
  },
  assumptions: DEFAULT_ASSUMPTIONS,
};

const validProperty = {
  name: 'Parow house',
  value: 2_000_000,
  bondBalance: 900_000,
  monthlyBondPayment: 9_000,
  monthlyRent: 15_000,
  monthlyCosts: 3_000,
};

interface Kind {
  path: string;
  singular: string;
  plural: string;
  valid: Record<string, unknown>;
  invalid: [string, Record<string, unknown>, string][];
}

const kinds: Kind[] = [
  {
    path: '/api/deals',
    singular: 'deal',
    plural: 'deals',
    valid: validDeal,
    invalid: [
      [
        'a deposit above the price',
        { ...validDeal, inputs: { ...validDeal.inputs, deposit: 2_000_000 } },
        'inputs.deposit',
      ],
      [
        'a term of zero',
        { ...validDeal, inputs: { ...validDeal.inputs, termYears: 0 } },
        'inputs.termYears',
      ],
      [
        'growth far above the limit',
        { ...validDeal, assumptions: { ...DEFAULT_ASSUMPTIONS, rentGrowth: 999 } },
        'assumptions.rentGrowth',
      ],
      ['missing inputs', { name: 'x', assumptions: DEFAULT_ASSUMPTIONS }, 'inputs'],
    ],
  },
  {
    path: '/api/properties',
    singular: 'property',
    plural: 'properties',
    valid: validProperty,
    invalid: [
      ['a value of zero', { ...validProperty, value: 0 }, 'value'],
      ['a negative bond balance', { ...validProperty, bondBalance: -1 }, 'bondBalance'],
      ['fractional rent', { ...validProperty, monthlyRent: 1.5 }, 'monthlyRent'],
      ['text in place of money', { ...validProperty, monthlyCosts: '3000' }, 'monthlyCosts'],
    ],
  },
];

function setup() {
  let now = START;
  const built = buildTestApp({ now: () => now, limits: { deals: 2, properties: 2 } });
  type Agent = ReturnType<typeof request.agent>;
  const agent = () => request.agent(built.app);
  const register = async (email: string, a: Agent = agent()) => {
    const res = await a.post('/api/auth/register').send({ email, password: PASSWORD });
    expect(res.status).toBe(201);
    return a;
  };
  const guest = async () => {
    const a = agent();
    const res = await a.post('/api/auth/guest').send({});
    expect(res.status).toBe(201);
    return { agent: a, user: res.body.user };
  };
  const advance = (ms: number) => {
    now = new Date(now.getTime() + ms);
  };
  return { ...built, agent, register, guest, advance };
}

describe.each(kinds)('$path', (kind) => {
  const { path, singular, plural, valid } = kind;

  it('needs a signed-in user on every route', async () => {
    const { app } = setup();
    const json = { 'Content-Type': 'application/json' };
    const id = '0123456789abcdef01234567';
    const calls = [
      request(app).get(path),
      request(app).post(path).send(valid),
      request(app).get(`${path}/${id}`),
      request(app).patch(`${path}/${id}`).send({ name: 'x' }),
      request(app).delete(`${path}/${id}`).set(json).send({}),
    ];
    for (const call of calls) {
      const res = await call;
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    }
  });

  it('creates, lists, reads, changes and deletes a record', async () => {
    const ctx = setup();
    const a = await ctx.register('ann@example.com');

    expect((await a.get(path)).body).toEqual({ [plural]: [] });

    const created = await a.post(path).send({ ...valid, name: '  Spaced name  ' });
    expect(created.status).toBe(201);
    const record = created.body[singular];
    expect(record).toMatchObject({ ...valid, name: 'Spaced name', expiresAt: null });
    expect(record.id).toMatch(/\S/);
    expect(record).not.toHaveProperty('ownerId');

    expect((await a.get(path)).body[plural]).toEqual([record]);
    expect((await a.get(`${path}/${record.id}`)).body[singular]).toEqual(record);

    const changed = await a.patch(`${path}/${record.id}`).send({ name: 'Renamed' });
    expect(changed.status).toBe(200);
    expect(changed.body[singular]).toMatchObject({ ...valid, name: 'Renamed', id: record.id });

    expect((await a.delete(`${path}/${record.id}`).send({})).status).toBe(204);
    expect((await a.get(`${path}/${record.id}`)).status).toBe(404);
    expect((await a.get(path)).body).toEqual({ [plural]: [] });
  });

  it.each(kind.invalid)('rejects %s and names the field', async (_name, body, field) => {
    const a = await setup().register('ann@example.com');
    const res = await a.post(path).send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.details.map((d: { path: string }) => d.path)).toContain(field);
    expect((await a.get(path)).body[plural]).toEqual([]);
  });

  it.each([
    ['no name', { ...valid, name: undefined }],
    ['an empty name', { ...valid, name: '   ' }],
    ['a name that is too long', { ...valid, name: 'x'.repeat(81) }],
    ['a name with a control character', { ...valid, name: 'bad\u0000name' }],
    ['a name that is not text', { ...valid, name: 42 }],
  ])('rejects %s', async (_name, body) => {
    const a = await setup().register('ann@example.com');
    const res = await a.post(path).send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d: { path: string }) => d.path)).toContain('name');
  });

  it.each(['ownerId', 'id', 'expiresAt', 'createdAt', 'isAdmin'])(
    'rejects a body that sets %s itself',
    async (field) => {
      const a = await setup().register('ann@example.com');
      const res = await a.post(path).send({ ...valid, [field]: 'x' });
      expect(res.status).toBe(400);
      expect((await a.get(path)).body[plural]).toEqual([]);
    },
  );

  it('rejects an empty or unknown change, and keeps the record as it was', async () => {
    const a = await setup().register('ann@example.com');
    const record = (await a.post(path).send(valid)).body[singular];
    expect((await a.patch(`${path}/${record.id}`).send({})).status).toBe(400);
    expect((await a.patch(`${path}/${record.id}`).send({ ownerId: 'bob' })).status).toBe(400);
    expect((await a.patch(`${path}/${record.id}`).send({ expiresAt: null })).status).toBe(400);
    expect((await a.get(`${path}/${record.id}`)).body[singular]).toEqual(record);
  });

  it('answers a missing or malformed id with 404', async () => {
    const a = await setup().register('ann@example.com');
    for (const id of ['0123456789abcdef01234567', 'not-an-id', '%24ne', '..%2Fsecret']) {
      expect((await a.get(`${path}/${id}`)).status, id).toBe(404);
      expect((await a.patch(`${path}/${id}`).send({ name: 'x' })).status, id).toBe(404);
      expect((await a.delete(`${path}/${id}`).send({})).status, id).toBe(404);
    }
  });

  it("keeps each user's records to themselves", async () => {
    const ctx = setup();
    const ann = await ctx.register('ann@example.com');
    const bob = await ctx.register('bob@example.com');
    const record = (await ann.post(path).send(valid)).body[singular];

    expect((await bob.get(path)).body[plural]).toEqual([]);
    expect((await bob.get(`${path}/${record.id}`)).status).toBe(404);
    expect((await bob.patch(`${path}/${record.id}`).send({ name: 'Hijacked' })).status).toBe(404);
    expect((await bob.delete(`${path}/${record.id}`).send({})).status).toBe(404);
    expect((await ann.get(`${path}/${record.id}`)).body[singular]).toEqual(record);
  });

  it('stops at the limit, and has room again after a delete', async () => {
    const a = await setup().register('ann@example.com');
    const first = (await a.post(path).send(valid)).body[singular];
    expect((await a.post(path).send(valid)).status).toBe(201);
    const blocked = await a.post(path).send(valid);
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.code).toBe('LIMIT_REACHED');
    await a.delete(`${path}/${first.id}`).send({});
    expect((await a.post(path).send(valid)).status).toBe(201);
  });

  it('counts the limit per user', async () => {
    const ctx = setup();
    const ann = await ctx.register('ann@example.com');
    const bob = await ctx.register('bob@example.com');
    await ann.post(path).send(valid);
    await ann.post(path).send(valid);
    expect((await bob.post(path).send(valid)).status).toBe(201);
  });

  describe('for a guest', () => {
    it('expires with the guest, and a registered user never expires', async () => {
      const ctx = setup();
      const guest = await ctx.guest();
      const kept = await ctx.register('ann@example.com');
      const mine = (await guest.agent.post(path).send(valid)).body[singular];
      const theirs = (await kept.post(path).send(valid)).body[singular];
      expect(mine.expiresAt).toBe(guest.user.expiresAt);
      expect(mine.expiresAt).toBe(new Date(START.getTime() + GUEST_LIFETIME_MS).toISOString());
      expect(theirs.expiresAt).toBeNull();
    });

    it('becomes permanent when the guest registers, and is still there days later', async () => {
      const ctx = setup();
      const guest = await ctx.guest();
      const record = (await guest.agent.post(path).send(valid)).body[singular];
      expect(record.expiresAt).not.toBeNull();

      await ctx.register('ann@example.com', guest.agent);
      const after = (await guest.agent.get(`${path}/${record.id}`)).body[singular];
      expect(after).toMatchObject({ id: record.id, expiresAt: null });

      ctx.advance(3 * DAY);
      const later = ctx.agent();
      const login = await later
        .post('/api/auth/login')
        .send({ email: 'ann@example.com', password: PASSWORD });
      expect(login.status).toBe(200);
      expect((await later.get(path)).body[plural]).toEqual([{ ...record, expiresAt: null }]);
    });

    it('stays expiring when the registration is refused', async () => {
      const ctx = setup();
      await ctx.register('taken@example.com');
      const guest = await ctx.guest();
      const record = (await guest.agent.post(path).send(valid)).body[singular];
      const refused = await guest.agent
        .post('/api/auth/register')
        .send({ email: 'taken@example.com', password: PASSWORD });
      expect(refused.status).toBe(409);
      const still = (await guest.agent.get(`${path}/${record.id}`)).body[singular];
      expect(still.expiresAt).toBe(guest.user.expiresAt);
    });
  });

  it('requires JSON on deletes too, so a cross-site form cannot delete', async () => {
    const a = await setup().register('ann@example.com');
    const record = (await a.post(path).send(valid)).body[singular];
    const res = await a.delete(`${path}/${record.id}`).set('Content-Type', 'text/plain');
    expect(res.status).toBe(415);
    expect((await a.get(`${path}/${record.id}`)).status).toBe(200);
  });
});
