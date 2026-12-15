import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { silentLogger } from '../src/logger.js';
import { createMemoryStore } from '../src/store/memory.js';

describe('rate limit', () => {
  const app = () =>
    createApp({
      store: createMemoryStore(),
      logger: silentLogger,
      rateLimit: { windowMs: 60_000, limit: 2 },
    });

  it('allows requests up to the limit', async () => {
    const server = app();
    expect((await request(server).get('/api/health')).status).toBe(200);
    expect((await request(server).get('/api/health')).status).toBe(200);
  });

  it('answers the next request with 429 in the standard error shape', async () => {
    const server = app();
    await request(server).get('/api/health');
    await request(server).get('/api/health');
    const res = await request(server).get('/api/health');
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
    expect(res.headers['retry-after']).toBeDefined();
  });
});
