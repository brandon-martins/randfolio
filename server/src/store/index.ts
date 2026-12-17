import { ConfigError, type Config } from '../config.js';
import { createMemoryStore } from './memory.js';
import { createMongoStore } from './mongo.js';
import type { Store } from './types.js';

export * from './memory.js';
export * from './types.js';
export * from './users.js';

/** Picks the store for the configuration and, for MongoDB, connects to it. */
export async function createStore(
  config: Pick<Config, 'useMockData' | 'mongodbUri'>,
): Promise<Store> {
  if (config.useMockData) return createMemoryStore();
  if (!config.mongodbUri) {
    throw new ConfigError('MONGODB_URI is required unless USE_MOCK_DATA=true.');
  }
  return createMongoStore(config.mongodbUri);
}
