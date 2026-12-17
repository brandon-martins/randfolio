import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from '../src/config.js';
import { createStore } from '../src/store/index.js';

const URI = 'mongodb://localhost:27017/randfolio';
const SECRET = 's'.repeat(32);

describe('loadConfig', () => {
  it('reads a full production-style environment', () => {
    expect(
      loadConfig({
        PORT: '4000',
        NODE_ENV: 'production',
        MONGODB_URI: URI,
        JWT_SECRET: SECRET,
      }),
    ).toEqual({
      port: 4000,
      useMockData: false,
      mongodbUri: URI,
      jwtSecret: SECRET,
      secureCookies: true,
    });
  });

  it('needs no database or secret in mock mode, and makes a throwaway secret', () => {
    const a = loadConfig({ USE_MOCK_DATA: 'true' });
    const b = loadConfig({ USE_MOCK_DATA: 'true' });
    expect(a).toMatchObject({ port: 3001, useMockData: true, mongodbUri: undefined });
    expect(a.secureCookies).toBe(false);
    expect(a.jwtSecret.length).toBeGreaterThanOrEqual(32);
    expect(a.jwtSecret).not.toBe(b.jwtSecret);
  });

  it('uses a secret that is given in mock mode, and treats a blank value as unset', () => {
    expect(loadConfig({ USE_MOCK_DATA: 'true', JWT_SECRET: SECRET }).jwtSecret).toBe(SECRET);
    expect(loadConfig({ USE_MOCK_DATA: 'true', JWT_SECRET: '', MONGODB_URI: ' ' })).toMatchObject({
      mongodbUri: undefined,
    });
  });

  it('requires the database and the secret unless mock data is on, naming both', () => {
    expect(() => loadConfig({})).toThrow(/MONGODB_URI is required.*JWT_SECRET is required/);
  });

  it('rejects a short secret and a non-MongoDB address', () => {
    expect(() => loadConfig({ MONGODB_URI: URI, JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
    expect(() => loadConfig({ MONGODB_URI: 'http://x', JWT_SECRET: SECRET })).toThrow(
      /MONGODB_URI/,
    );
  });

  it.each(['0', '70000', 'abc', '3000.5'])('rejects the port %s', (port) => {
    expect(() => loadConfig({ USE_MOCK_DATA: 'true', PORT: port })).toThrow(ConfigError);
  });

  it.each(['yes', '1', 'TRUE'])('rejects USE_MOCK_DATA=%s', (value) => {
    expect(() => loadConfig({ USE_MOCK_DATA: value })).toThrow(/USE_MOCK_DATA/);
  });
});

describe('createStore', () => {
  it('returns the in-memory store in mock mode', async () => {
    expect((await createStore({ useMockData: true, mongodbUri: undefined })).kind).toBe('memory');
  });

  it('refuses to run without mock data and without a database address', async () => {
    await expect(createStore({ useMockData: false, mongodbUri: undefined })).rejects.toThrow(
      /MONGODB_URI/,
    );
  });
});
