import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { silentLogger } from '../src/logger.js';
import { createMemoryStore } from '../src/store/memory.js';
import type { Store } from '../src/store/types.js';
import { buildTestApp } from './support/app.js';

function appWith(store: Store = createMemoryStore()) {
  return buildTestApp({ store, logger: silentLogger }).app;
}

describe('GET /api/health', () => {
  it('reports ok and the store kind', async () => {
    const res = await request(appWith()).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', store: 'memory' });
  });

  it('reports 503 and logs when the store is unreachable', async () => {
    const error = vi.fn();
    const broken: Store = {
      ...createMemoryStore(),
      ping: () => Promise.reject(new Error('connection refused')),
    };
    const res = await request(buildTestApp({ store: broken, logger: { error } }).app).get(
      '/api/health',
    );
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'unavailable', store: 'memory' });
    expect(error).toHaveBeenCalledOnce();
  });

  it('forbids caching of API responses', async () => {
    const res = await request(appWith()).get('/api/health');
    expect(res.headers['cache-control']).toBe('no-store');
  });
});

describe('app defaults', () => {
  it('sets security headers and does not advertise Express', async () => {
    const res = await request(appWith()).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('answers an unknown path with a JSON 404', async () => {
    const res = await request(appWith()).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
