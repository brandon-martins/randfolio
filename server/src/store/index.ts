import { ConfigError, type Config } from '../config.js';
import { createMemoryStore } from './memory.js';
import type { Store } from './types.js';

export * from './memory.js';
export * from './types.js';

/** Picks the store for the configuration. Only the in-memory store exists so far. */
export function createStore(config: Pick<Config, 'useMockData'>): Store {
  if (config.useMockData) return createMemoryStore();
  throw new ConfigError('The MongoDB store is not built yet. Set USE_MOCK_DATA=true to run.');
}
