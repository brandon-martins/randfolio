import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createMongoStore, toUserRecord, type UserDocument } from '../src/store/mongo.js';
import type { Store } from '../src/store/types.js';
import { describeUserRepository } from './support/userRepositoryContract.js';

// Needs a real MongoDB, so it runs in CI and wherever MONGODB_URI_TEST is set, and skips otherwise.
const uri = process.env.MONGODB_URI_TEST;

/** Points the address at a database of its own, whatever database the address named. */
function uniqueDatabaseUri(address: string): string {
  if (!address) return address;
  const url = new URL(address);
  url.pathname = `/randfolio-test-${randomUUID()}`;
  return url.toString();
}

describe('toUserRecord', () => {
  const base: UserDocument & { _id: mongoose.Types.ObjectId } = {
    _id: new mongoose.Types.ObjectId('0123456789abcdef01234567'),
    isGuest: true,
    expiresAt: new Date('2026-12-15T10:00:00.000Z'),
    createdAt: new Date('2026-12-14T10:00:00.000Z'),
    updatedAt: new Date('2026-12-14T10:00:00.000Z'),
  };

  it('maps a guest document, filling absent fields with null', () => {
    expect(toUserRecord(base)).toEqual({
      id: '0123456789abcdef01234567',
      email: null,
      passwordHash: null,
      isGuest: true,
      expiresAt: '2026-12-15T10:00:00.000Z',
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
    });
  });

  it('maps an account document with no expiry', () => {
    const account = { ...base, email: 'a@b.co', passwordHash: 'h', isGuest: false };
    delete account.expiresAt;
    expect(toUserRecord(account)).toMatchObject({
      email: 'a@b.co',
      passwordHash: 'h',
      isGuest: false,
      expiresAt: null,
    });
  });
});

describe.skipIf(!uri)('MongoDB store', () => {
  let store: Store;
  let admin: mongoose.Connection;
  // A database of its own per run, dropped afterwards, so reruns and parallel runs never clash.
  const databaseUri = uniqueDatabaseUri(uri ?? '');

  beforeAll(async () => {
    store = await createMongoStore(databaseUri);
    admin = await mongoose.createConnection(databaseUri).asPromise();
  });

  afterAll(async () => {
    await admin.dropDatabase();
    await admin.close();
    await store.close();
  });

  describeUserRepository('MongoDB', () => store.users);

  it('answers a ping', async () => {
    await expect(store.ping()).resolves.toBeUndefined();
  });

  it('has the expiry and partial unique email indexes', async () => {
    const indexes = await admin.collection('users').indexes();
    const expiry = indexes.find((index) => index.key.expiresAt === 1);
    expect(expiry?.expireAfterSeconds).toBe(0);
    const email = indexes.find((index) => index.key.email === 1);
    expect(email?.unique).toBe(true);
    expect(email?.partialFilterExpression).toEqual({ email: { $type: 'string' } });
  });
});
