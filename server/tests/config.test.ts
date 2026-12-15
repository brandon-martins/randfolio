import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from '../src/config.js';
import { createStore } from '../src/store/index.js';

describe('loadConfig', () => {
  it('uses safe defaults: port 3001 and no mock data', () => {
    expect(loadConfig({})).toEqual({ port: 3001, useMockData: false });
  });

  it('reads the port and the mock-data switch', () => {
    expect(loadConfig({ PORT: '4000', USE_MOCK_DATA: 'true' })).toEqual({
      port: 4000,
      useMockData: true,
    });
  });

  it.each(['0', '70000', 'abc', '3000.5'])('rejects the port %s', (port) => {
    expect(() => loadConfig({ PORT: port })).toThrow(ConfigError);
  });

  it.each(['yes', '1', 'TRUE'])('rejects USE_MOCK_DATA=%s', (value) => {
    expect(() => loadConfig({ USE_MOCK_DATA: value })).toThrow(/USE_MOCK_DATA/);
  });
});

describe('createStore', () => {
  it('returns the in-memory store in mock mode', () => {
    expect(createStore({ useMockData: true }).kind).toBe('memory');
  });

  it('refuses to start without mock data until the MongoDB store exists', () => {
    expect(() => createStore({ useMockData: false })).toThrow(/USE_MOCK_DATA=true/);
  });
});
