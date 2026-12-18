import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOwnedModel, MongoRepository } from '../src/store/mongoRepository.js';
import { createMongoStore, openConnection } from '../src/store/mongo.js';
import type { Store } from '../src/store/types.js';
import { describeRepository, type Note } from './support/repositoryContract.js';

// Needs a real MongoDB, so it runs in CI and wherever MONGODB_URI_TEST is set, and skips otherwise.
const uri = process.env.MONGODB_URI_TEST;

/** Points the address at a database of its own, whatever database the address named. */
function uniqueDatabaseUri(address: string): string {
  if (!address) return address;
  const url = new URL(address);
  url.pathname = `/randfolio-test-${randomUUID()}`;
  return url.toString();
}

describe.skipIf(!uri)('MongoDB records', () => {
  const databaseUri = uniqueDatabaseUri(uri ?? '');
  let connection: mongoose.Connection;
  let repository: MongoRepository<Note>;
  let store: Store;

  beforeAll(async () => {
    connection = await openConnection(databaseUri);
    const model = createOwnedModel(connection, 'Note', {
      title: { type: String, required: true },
      tags: [String],
      nested: { level: { type: Number, required: true } },
    });
    await model.init();
    repository = new MongoRepository<Note>(model);
    store = await createMongoStore(databaseUri);
  });

  afterAll(async () => {
    await connection.dropDatabase();
    await connection.close();
    await store.close();
  });

  describeRepository('MongoDB', () => repository);

  it('has the owner-and-date lookup index and the expiry index on every kind of record', async () => {
    for (const name of ['notes', 'deals', 'properties']) {
      const indexes = await connection.collection(name).indexes();
      const expiry = indexes.find((index) => index.key.expiresAt === 1);
      expect(expiry?.expireAfterSeconds, `${name} expiry index`).toBe(0);
      const lookup = indexes.find((index) => index.key.ownerId === 1 && index.key.createdAt === 1);
      expect(lookup, `${name} lookup index`).toBeDefined();
    }
  });

  it('stores and returns a real saved deal and a real property', async () => {
    const deal = await store.deals.create('owner-1', {
      name: 'Flat in Sea Point',
      inputs: {
        purchasePrice: 1_500_000,
        deposit: 150_000,
        interestRate: 10.75,
        termYears: 20,
        monthlyRent: 12_000,
        monthlyCosts: 2_500,
        otherBuyingCosts: 0,
      },
      assumptions: { rentGrowth: 4.5, costInflation: 5.5, appreciation: 4.5, rateRisePoints: 0 },
    });
    expect(await store.deals.findById('owner-1', deal.id)).toEqual(deal);
    expect(Object.keys(deal.inputs).sort()).toEqual(
      [
        'deposit',
        'interestRate',
        'monthlyCosts',
        'monthlyRent',
        'otherBuyingCosts',
        'purchasePrice',
        'termYears',
      ].sort(),
    );

    const property = await store.properties.create('owner-1', {
      name: 'House in Parow',
      value: 2_000_000,
      bondBalance: 900_000,
      monthlyBondPayment: 9_000,
      monthlyRent: 15_000,
      monthlyCosts: 3_000,
    });
    expect(await store.properties.list('owner-1')).toEqual([property]);
  });
});
