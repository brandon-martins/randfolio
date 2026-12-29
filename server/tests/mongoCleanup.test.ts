import mongoose from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMongoStore, openConnection } from '../src/store/mongo.js';

/** A stand-in connection that records whether it was closed. */
function fakeConnection(overrides: Record<string, unknown> = {}) {
  const connection = {
    close: vi.fn().mockResolvedValue(undefined),
    asPromise: vi.fn(),
    ...overrides,
  };
  connection.asPromise.mockResolvedValue(connection);
  return connection;
}

function useConnection(connection: unknown): void {
  vi.spyOn(mongoose, 'createConnection').mockReturnValue(connection as mongoose.Connection);
}

describe('closing a connection that failed', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('closes the connection when it cannot connect', async () => {
    const failure = new Error('Could not connect to any servers');
    const connection = fakeConnection();
    connection.asPromise.mockRejectedValue(failure);
    useConnection(connection);

    await expect(openConnection('mongodb://example.invalid/x')).rejects.toBe(failure);
    expect(connection.close).toHaveBeenCalledOnce();
  });

  it('reports the connection error even if closing also fails', async () => {
    const failure = new Error('Could not connect to any servers');
    const connection = fakeConnection({ close: vi.fn().mockRejectedValue(new Error('close')) });
    connection.asPromise.mockRejectedValue(failure);
    useConnection(connection);

    await expect(openConnection('mongodb://example.invalid/x')).rejects.toBe(failure);
  });

  it('closes the connection when building the models or indexes fails', async () => {
    const failure = new Error('index build failed');
    const connection = fakeConnection({
      model: vi.fn(() => {
        throw failure;
      }),
    });
    useConnection(connection);

    await expect(createMongoStore('mongodb://example.invalid/x')).rejects.toBe(failure);
    expect(connection.close).toHaveBeenCalledOnce();
  });

  it('leaves a working connection open', async () => {
    const connection = fakeConnection();
    useConnection(connection);

    await expect(openConnection('mongodb://example.invalid/x')).resolves.toBe(connection);
    expect(connection.close).not.toHaveBeenCalled();
  });
});
