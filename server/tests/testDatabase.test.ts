import { describe, expect, it } from 'vitest';
import {
  ATLAS_DATABASE_NAME_LIMIT,
  testDatabaseName,
  uniqueDatabaseUri,
} from './support/testDatabase.js';

describe('the name of a test database', () => {
  it('fits what Atlas allows, so the MongoDB tests run there as well as locally', () => {
    expect(Buffer.byteLength(testDatabaseName())).toBeLessThanOrEqual(ATLAS_DATABASE_NAME_LIMIT);
  });

  it('differs from run to run', () => {
    const names = new Set(Array.from({ length: 200 }, () => testDatabaseName()));
    expect(names.size).toBe(200);
  });

  it('replaces whatever database the address named, and keeps the rest of it', () => {
    const address =
      'mongodb+srv://user:secret@cluster0.example.mongodb.net/mine?retryWrites=true&w=majority';
    const result = new URL(uniqueDatabaseUri(address));
    expect(result.pathname).toMatch(/^\/rf-test-[0-9a-f]{12}$/);
    expect(result.username).toBe('user');
    expect(result.host).toBe('cluster0.example.mongodb.net');
    expect(result.search).toBe('?retryWrites=true&w=majority');
  });

  it('leaves an empty address alone', () => {
    expect(uniqueDatabaseUri('')).toBe('');
  });
});
