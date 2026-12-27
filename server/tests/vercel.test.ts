import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfigError } from '../src/config.js';
import { silentLogger } from '../src/logger.js';
import { createMemoryStore } from '../src/store/memory.js';
import type { Store } from '../src/store/types.js';
import { createVercelHandler, type VercelHandler } from '../src/vercel.js';
import { buildTestApp } from './support/app.js';

const MOCK_ENV = { USE_MOCK_DATA: 'true' };

let handler: VercelHandler | undefined;

afterEach(async () => {
  await handler?.close();
  handler = undefined;
});

describe('the Vercel handler', () => {
  it('serves the API from the first request', async () => {
    handler = createVercelHandler({ env: MOCK_ENV, logger: silentLogger });
    const res = await request(handler).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', store: 'memory' });
  });

  it('opens the store once and reuses it for every later request', async () => {
    const openStore = vi.fn((): Promise<Store> => Promise.resolve(createMemoryStore()));
    handler = createVercelHandler({ env: MOCK_ENV, openStore, logger: silentLogger });
    await request(handler).get('/api/health');
    await request(handler).get('/api/health');
    await request(handler).get('/api/health');
    expect(openStore).toHaveBeenCalledOnce();
  });

  it('opens the store once even when the first requests arrive together', async () => {
    const openStore = vi.fn((): Promise<Store> => Promise.resolve(createMemoryStore()));
    handler = createVercelHandler({ env: MOCK_ENV, openStore, logger: silentLogger });
    await Promise.all([
      request(handler).get('/api/health'),
      request(handler).get('/api/health'),
      request(handler).get('/api/health'),
    ]);
    expect(openStore).toHaveBeenCalledOnce();
  });

  it('keeps a session between requests, since the same app and store answer them', async () => {
    handler = createVercelHandler({ env: MOCK_ENV, logger: silentLogger });
    const agent = request.agent(handler);
    const guest = await agent.post('/api/auth/guest').set('Content-Type', 'application/json');
    expect(guest.status).toBe(201);
    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.isGuest).toBe(true);
  });

  it('answers 500 in the standard shape when the store cannot open, and tries again next time', async () => {
    const error = vi.fn();
    const openStore = vi
      .fn<() => Promise<Store>>()
      .mockRejectedValueOnce(new Error('connect ECONNREFUSED 10.0.0.1:27017 password=hunter2'))
      .mockResolvedValue(createMemoryStore());
    handler = createVercelHandler({ env: MOCK_ENV, openStore, logger: { error } });

    const failed = await request(handler).get('/api/health');
    expect(failed.status).toBe(500);
    expect(failed.body.error.code).toBe('INTERNAL_ERROR');
    expect(failed.headers['cache-control']).toBe('no-store');
    // The cause goes to the log, never to the visitor.
    expect(JSON.stringify(failed.body)).not.toMatch(/ECONNREFUSED|hunter2|10\.0\.0\.1/);
    expect(error).toHaveBeenCalledOnce();

    const retried = await request(handler).get('/api/health');
    expect(retried.status).toBe(200);
    expect(openStore).toHaveBeenCalledTimes(2);
  });

  it('says the server is not configured, without naming settings, when the environment is wrong', async () => {
    const error = vi.fn();
    handler = createVercelHandler({ env: {}, logger: { error } });
    const res = await request(handler).get('/api/health');
    expect(res.status).toBe(500);
    expect(res.body.error.message).toBe('The server is not configured.');
    expect(JSON.stringify(res.body)).not.toMatch(/MONGODB_URI|JWT_SECRET/);
    expect(error.mock.calls[0]?.[1]).toBeInstanceOf(ConfigError);
  });

  it('closes the store it opened', async () => {
    const store = createMemoryStore();
    const close = vi.spyOn(store, 'close');
    handler = createVercelHandler({
      env: MOCK_ENV,
      openStore: () => Promise.resolve(store),
      logger: silentLogger,
    });
    await request(handler).get('/api/health');
    await handler.close();
    expect(close).toHaveBeenCalledOnce();
  });

  it('marks the session cookie Secure in production', async () => {
    handler = createVercelHandler({
      env: { ...MOCK_ENV, NODE_ENV: 'production' },
      logger: silentLogger,
    });
    const res = await request(handler)
      .post('/api/auth/guest')
      .set('Content-Type', 'application/json');
    expect(res.headers['set-cookie']?.[0]).toMatch(/;\s*Secure/i);
  });
});

describe('behind a proxy', () => {
  it('has the handler count each visitor by the address Vercel forwards', async () => {
    handler = createVercelHandler({
      env: MOCK_ENV,
      logger: silentLogger,
      rateLimit: { windowMs: 60_000, limit: 1 },
    });
    const get = (address: string) =>
      request(handler as VercelHandler)
        .get('/api/health')
        .set('X-Forwarded-For', address);
    expect((await get('198.51.100.1')).status).toBe(200);
    expect((await get('198.51.100.2')).status).toBe(200);
    expect((await get('198.51.100.1')).status).toBe(429);
  });

  it('counts each client address separately when one proxy is trusted', async () => {
    const { app } = buildTestApp({ rateLimit: { windowMs: 60_000, limit: 1 }, trustProxy: 1 });
    const get = (address: string) =>
      request(app).get('/api/health').set('X-Forwarded-For', address);
    expect((await get('198.51.100.1')).status).toBe(200);
    expect((await get('198.51.100.2')).status).toBe(200);
    expect((await get('198.51.100.1')).status).toBe(429);
  });

  it('cannot be fooled by a made-up address in front of the real one', async () => {
    const { app } = buildTestApp({ rateLimit: { windowMs: 60_000, limit: 1 }, trustProxy: 1 });
    const get = (forwarded: string) =>
      request(app).get('/api/health').set('X-Forwarded-For', forwarded);
    expect((await get('203.0.113.9, 198.51.100.1')).status).toBe(200);
    // The proxy added the last address; the first one is whatever the client claimed.
    expect((await get('203.0.113.77, 198.51.100.1')).status).toBe(429);
  });
});
