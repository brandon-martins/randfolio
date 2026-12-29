import mongoose, { Schema, type Model, type Types } from 'mongoose';
import { createOwnedModel, MongoRepository, OBJECT_ID } from './mongoRepository.js';
import type { Property, SavedDeal } from './records.js';
import type { Store } from './types.js';
import {
  DuplicateEmailError,
  normaliseEmail,
  type NewAccount,
  type UserRecord,
  type UserRepository,
} from './users.js';

/** How a user is stored. Guests have no email or hash; accounts have no expiry. */
export interface UserDocument {
  /** Lower-case email, present on accounts only. */
  email?: string;
  /** Password hash, present on accounts only. */
  passwordHash?: string;
  /** True until the guest registers. */
  isGuest: boolean;
  /** When MongoDB deletes the guest, present on guests only. */
  expiresAt?: Date;
  /** Set by Mongoose. */
  createdAt: Date;
  /** Set by Mongoose. */
  updatedAt: Date;
}

const userSchema = new Schema<UserDocument>(
  {
    email: { type: String },
    passwordHash: { type: String },
    isGuest: { type: Boolean, required: true },
    expiresAt: { type: Date },
  },
  { timestamps: true, versionKey: false },
);

// Guests have no email, and a plain unique index would treat all of them as one duplicate "null".
userSchema.index(
  { email: 1 },
  { unique: true, partialFilterExpression: { email: { $type: 'string' } } },
);
// MongoDB deletes a guest when its date passes. Accounts have no date, so they are never touched.
userSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const DUPLICATE_KEY = 11000;

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === DUPLICATE_KEY
  );
}

/** Converts a stored document to the record the rest of the server uses. */
export function toUserRecord(doc: UserDocument & { _id: Types.ObjectId }): UserRecord {
  return {
    id: doc._id.toString(),
    email: doc.email ?? null,
    passwordHash: doc.passwordHash ?? null,
    isGuest: doc.isGuest,
    expiresAt: doc.expiresAt ? doc.expiresAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

/** A user repository backed by a MongoDB collection. */
export class MongoUserRepository implements UserRepository {
  private readonly model: Model<UserDocument>;

  /** Wraps a Mongoose model built from the user schema. */
  constructor(model: Model<UserDocument>) {
    this.model = model;
  }

  /** Creates a guest that expires at the given time. */
  async createGuest(expiresAt: string): Promise<UserRecord> {
    const doc = await this.model.create({ isGuest: true, expiresAt: new Date(expiresAt) });
    return toUserRecord(doc.toObject());
  }

  /** Creates a registered account. */
  async createAccount(account: NewAccount): Promise<UserRecord> {
    try {
      const doc = await this.model.create({
        email: normaliseEmail(account.email),
        passwordHash: account.passwordHash,
        isGuest: false,
      });
      return toUserRecord(doc.toObject());
    } catch (error) {
      if (isDuplicateKey(error)) throw new DuplicateEmailError();
      throw error;
    }
  }

  /** Returns the user with this id, or null. */
  async findById(id: string): Promise<UserRecord | null> {
    // A malformed id would make Mongoose throw instead of finding nothing.
    if (!OBJECT_ID.test(id)) return null;
    const doc = await this.model.findById(id).lean();
    return doc ? toUserRecord(doc) : null;
  }

  /** Returns the account with this email, or null. */
  async findByEmail(email: string): Promise<UserRecord | null> {
    const doc = await this.model.findOne({ email: normaliseEmail(email) }).lean();
    return doc ? toUserRecord(doc) : null;
  }

  /** Turns a guest into an account, keeping its id. */
  async convertGuest(id: string, account: NewAccount): Promise<UserRecord | null> {
    if (!OBJECT_ID.test(id)) return null;
    try {
      const doc = await this.model
        .findOneAndUpdate(
          // The isGuest filter makes this one atomic step, so two requests cannot both convert.
          { _id: id, isGuest: true },
          {
            $set: {
              email: normaliseEmail(account.email),
              passwordHash: account.passwordHash,
              isGuest: false,
            },
            $unset: { expiresAt: '' },
          },
          { returnDocument: 'after' },
        )
        .lean();
      return doc ? toUserRecord(doc) : null;
    } catch (error) {
      if (isDuplicateKey(error)) throw new DuplicateEmailError();
      throw error;
    }
  }
}

const money = { type: Number, required: true };

const dealFields = {
  name: { type: String, required: true },
  inputs: {
    purchasePrice: money,
    deposit: money,
    interestRate: money,
    termYears: money,
    monthlyRent: money,
    monthlyCosts: money,
    otherBuyingCosts: money,
  },
  assumptions: {
    rentGrowth: money,
    costInflation: money,
    appreciation: money,
    rateRisePoints: money,
  },
};

const propertyFields = {
  name: { type: String, required: true },
  value: money,
  bondBalance: money,
  monthlyBondPayment: money,
  monthlyRent: money,
  monthlyCosts: money,
};

/** Closes a connection while handling a failure, without hiding the failure with its own. */
async function closeQuietly(connection: mongoose.Connection): Promise<void> {
  try {
    await connection.close();
  } catch {
    // The caller is already reporting the first error; a second one adds nothing.
  }
}

/** Opens a connection that filters out query operators hidden in values. */
export async function openConnection(uri: string): Promise<mongoose.Connection> {
  const connection = mongoose.createConnection(uri, {
    serverSelectionTimeoutMS: 5000,
    // Each serverless instance holds its own pool and a free Atlas cluster allows 500 connections
    // in all, so keep each pool small. A few connections are plenty for one instance.
    maxPoolSize: 5,
    // Turns a smuggled query operator in a value into a plain equality match.
    sanitizeFilter: true,
  });
  try {
    return await connection.asPromise();
  } catch (error) {
    // A failed attempt would otherwise keep retrying in the background, and the API retries
    // the whole start on its next request.
    await closeQuietly(connection);
    throw error;
  }
}

/** Connects to MongoDB, builds the indexes and returns the store. Rejects if it cannot connect. */
export async function createMongoStore(uri: string): Promise<Store> {
  const connection = await openConnection(uri);
  try {
    return await buildStore(connection);
  } catch (error) {
    await closeQuietly(connection);
    throw error;
  }
}

/** Builds the models and indexes on an open connection and returns the store. */
async function buildStore(connection: mongoose.Connection): Promise<Store> {
  const userModel = connection.model<UserDocument>('User', userSchema);
  const dealModel = createOwnedModel(connection, 'Deal', dealFields);
  const propertyModel = createOwnedModel(connection, 'Property', propertyFields);
  // Waits for the unique, lookup and expiry indexes, so no request runs before they exist.
  await Promise.all([userModel.init(), dealModel.init(), propertyModel.init()]);
  return {
    kind: 'mongodb',
    users: new MongoUserRepository(userModel),
    deals: new MongoRepository<SavedDeal>(dealModel),
    properties: new MongoRepository<Property>(propertyModel),
    ping: async () => {
      const db = connection.db;
      if (!db) throw new Error('The MongoDB connection is not open.');
      await db.command({ ping: 1 });
    },
    close: async () => {
      await connection.close();
    },
  };
}
