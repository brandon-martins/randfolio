import mongoose, { Schema, type Model, type Types } from 'mongoose';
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

const OBJECT_ID = /^[0-9a-f]{24}$/i;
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

/** Connects to MongoDB, builds the indexes and returns the store. Rejects if it cannot connect. */
export async function createMongoStore(uri: string): Promise<Store> {
  const connection = await mongoose
    .createConnection(uri, {
      serverSelectionTimeoutMS: 5000,
      // Turns a smuggled query operator in a value into a plain equality match.
      sanitizeFilter: true,
    })
    .asPromise();
  const model = connection.model<UserDocument>('User', userSchema);
  // Waits for the unique and expiry indexes, so no request runs before they exist.
  await model.init();
  return {
    kind: 'mongodb',
    users: new MongoUserRepository(model),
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
