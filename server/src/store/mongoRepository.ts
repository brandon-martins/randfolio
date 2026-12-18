import mongoose, {
  Schema,
  type Connection,
  type Model,
  type SchemaDefinition,
  type Types,
} from 'mongoose';
import type { CreateOptions, NewRecord, OwnedRecord, RecordChanges, Repository } from './types.js';

/** What every owned record looks like in MongoDB, besides its own fields. */
export interface OwnedDocument {
  /** The user the record belongs to. */
  ownerId: string;
  /** When MongoDB deletes the record; absent for a record that is kept. */
  expiresAt?: Date;
  /** Set by Mongoose. */
  createdAt: Date;
  /** Set by Mongoose. */
  updatedAt: Date;
  /** The record's own fields. */
  [field: string]: unknown;
}

/** The model type that `connection.model` returns for an owned schema. */
export type OwnedModel = Model<OwnedDocument>;

/** A 24-character hexadecimal MongoDB id. Anything else cannot match a record. */
export const OBJECT_ID = /^[0-9a-f]{24}$/i;

/** Builds the schema for a kind of record: its own fields plus the owner, expiry and indexes. */
export function createOwnedSchema(fields: SchemaDefinition): Schema<OwnedDocument> {
  const schema = new Schema<OwnedDocument>(
    {
      ownerId: { type: String, required: true },
      expiresAt: { type: Date },
      ...fields,
    },
    { timestamps: true, versionKey: false },
  );
  // Lists are always one owner's records, oldest first.
  schema.index({ ownerId: 1, createdAt: 1 });
  // MongoDB deletes a record when its date passes. Records with no date are never touched.
  schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  return schema;
}

/** Registers a kind of record on the connection and returns its model. */
export function createOwnedModel(
  connection: Connection,
  name: string,
  fields: SchemaDefinition,
): OwnedModel {
  // `connection.model` adds typing the repository never uses, such as the `id` virtual.
  return connection.model(name, createOwnedSchema(fields)) as unknown as OwnedModel;
}

/** Fields no caller may set or change. */
const PROTECTED = ['_id', 'id', 'ownerId', 'createdAt', 'updatedAt', 'expiresAt'];

function toRecord<T extends OwnedRecord>(doc: OwnedDocument & { _id: Types.ObjectId }): T {
  const { _id, createdAt, updatedAt, expiresAt, ...fields } = doc;
  return {
    ...fields,
    id: _id.toString(),
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
    expiresAt: expiresAt ? expiresAt.toISOString() : null,
  } as unknown as T;
}

/** A repository backed by a MongoDB collection. It has the same behaviour as MemoryRepository. */
export class MongoRepository<T extends OwnedRecord> implements Repository<T> {
  private readonly model: OwnedModel;
  private readonly now: () => Date;

  /** Wraps a model built from `createOwnedSchema`. */
  constructor(model: OwnedModel, now: () => Date = () => new Date()) {
    this.model = model;
    this.now = now;
  }

  /**
   * Matches the owner's records that have not expired. A record with no expiry date matches too.
   * `trusted` tells the connection's filter sanitiser that this operator is ours, not input.
   */
  private live(ownerId: string): Record<string, unknown> {
    return { ownerId, expiresAt: mongoose.trusted({ $not: { $lte: this.now() } }) };
  }

  /** Stores a new record for the owner. */
  async create(ownerId: string, data: NewRecord<T>, options: CreateOptions = {}): Promise<T> {
    const doc: Record<string, unknown> = { ...structuredClone(data), ownerId };
    // Whatever `data` held under these names is dropped; the database makes its own.
    for (const key of PROTECTED) delete doc[key];
    doc.ownerId = ownerId;
    if (options.expiresAt) doc.expiresAt = new Date(options.expiresAt);
    const created = await this.model.create(doc);
    return toRecord<T>(created.toObject());
  }

  /** Returns the owner's record with this id, or null. */
  async findById(ownerId: string, id: string): Promise<T | null> {
    // A malformed id would make Mongoose throw instead of finding nothing.
    if (!OBJECT_ID.test(id)) return null;
    const doc = await this.model.findOne({ ...this.live(ownerId), _id: id }).lean();
    return doc ? toRecord<T>(doc) : null;
  }

  /** Counts the owner's records that have not expired. */
  async count(ownerId: string): Promise<number> {
    return this.model.countDocuments(this.live(ownerId));
  }

  /** Returns the owner's records that have not expired, oldest first. */
  async list(ownerId: string): Promise<T[]> {
    const docs = await this.model.find(this.live(ownerId)).sort({ createdAt: 1, _id: 1 }).lean();
    return docs.map((doc) => toRecord<T>(doc));
  }

  /** Applies changes to the owner's record. */
  async update(ownerId: string, id: string, changes: RecordChanges<T>): Promise<T | null> {
    if (!OBJECT_ID.test(id)) return null;
    const set: Record<string, unknown> = { ...structuredClone(changes) };
    for (const key of PROTECTED) delete set[key];
    if (Object.keys(set).length === 0) return this.findById(ownerId, id);
    const doc = await this.model
      .findOneAndUpdate(
        { ...this.live(ownerId), _id: id },
        { $set: set },
        { returnDocument: 'after', runValidators: true },
      )
      .lean();
    return doc ? toRecord<T>(doc) : null;
  }

  /** Deletes the owner's record. */
  async remove(ownerId: string, id: string): Promise<boolean> {
    if (!OBJECT_ID.test(id)) return false;
    const result = await this.model.deleteOne({ ...this.live(ownerId), _id: id });
    return result.deletedCount === 1;
  }

  /** Deletes everything the owner has. */
  async removeAllOwnedBy(ownerId: string): Promise<number> {
    const result = await this.model.deleteMany({ ownerId });
    return result.deletedCount;
  }

  /** Makes the owner's expiring records permanent. */
  async keepAllOwnedBy(ownerId: string): Promise<number> {
    const result = await this.model.updateMany(
      { ownerId, expiresAt: mongoose.trusted({ $gt: this.now() }) },
      { $unset: { expiresAt: '' } },
    );
    return result.modifiedCount;
  }
}
