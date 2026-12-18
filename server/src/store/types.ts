import type { Property, SavedDeal } from './records.js';
import type { UserRepository } from './users.js';

/** Fields every stored record has. The repository sets them; callers never do. */
export interface OwnedRecord {
  /** Unique identifier, assigned on creation. */
  id: string;
  /** The user the record belongs to. */
  ownerId: string;
  /** When the record was created, as an ISO 8601 string. */
  createdAt: string;
  /** When the record last changed, as an ISO 8601 string. */
  updatedAt: string;
  /**
   * When the record is deleted, as an ISO 8601 string; null when it is kept for good. Records of
   * a guest expire with the guest. A record past this date no longer exists as far as any
   * method here is concerned, even before the database has swept it.
   */
  expiresAt: string | null;
}

/** Options for creating a record. */
export interface CreateOptions {
  /** When the record expires; leave it out or pass null for a record that is kept. */
  expiresAt?: string | null;
}

/** The fields a caller supplies when creating a record. */
export type NewRecord<T extends OwnedRecord> = Omit<T, keyof OwnedRecord>;

/** The fields a caller may change on an existing record. */
export type RecordChanges<T extends OwnedRecord> = Partial<NewRecord<T>>;

/**
 * Storage for one kind of record, scoped by owner. Every method takes the owner, so a route
 * cannot read or change another user's data by mistake, and `update` cannot change the owner.
 * A record that exists but belongs to someone else is reported as missing, never as forbidden.
 */
export interface Repository<T extends OwnedRecord> {
  /** Stores a new record for the owner and returns it with its generated fields. */
  create: (ownerId: string, data: NewRecord<T>, options?: CreateOptions) => Promise<T>;
  /** Returns the owner's record with this id, or null. */
  findById: (ownerId: string, id: string) => Promise<T | null>;
  /** Counts the owner's records. */
  count: (ownerId: string) => Promise<number>;
  /** Returns all of the owner's records, oldest first. */
  list: (ownerId: string) => Promise<T[]>;
  /** Applies changes to the owner's record and returns it, or null when there is none. */
  update: (ownerId: string, id: string, changes: RecordChanges<T>) => Promise<T | null>;
  /** Deletes the owner's record and says whether one was deleted. */
  remove: (ownerId: string, id: string) => Promise<boolean>;
  /** Deletes everything the owner has and returns how many records went. */
  removeAllOwnedBy: (ownerId: string) => Promise<number>;
  /** Makes the owner's expiring records permanent and returns how many it changed. */
  keepAllOwnedBy: (ownerId: string) => Promise<number>;
}

/** A data store the API runs on. Later pull requests add a repository for each record kind. */
export interface Store {
  /** Which implementation this is, shown by the health endpoint. */
  readonly kind: 'memory' | 'mongodb';
  /** Guests and registered accounts. */
  readonly users: UserRepository;
  /** Saved deals. */
  readonly deals: Repository<SavedDeal>;
  /** Properties the user owns. */
  readonly properties: Repository<Property>;
  /** Resolves when the store is reachable and rejects when it is not. */
  ping: () => Promise<void>;
  /** Releases connections. Safe to call once, on shutdown. */
  close: () => Promise<void>;
}
