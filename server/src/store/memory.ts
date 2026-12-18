import { randomUUID } from 'node:crypto';
import type { Property, SavedDeal } from './records.js';
import type {
  CreateOptions,
  NewRecord,
  OwnedRecord,
  RecordChanges,
  Repository,
  Store,
} from './types.js';
import {
  DuplicateEmailError,
  normaliseEmail,
  type NewAccount,
  type UserRecord,
  type UserRepository,
} from './users.js';

/** Hooks that make the in-memory repository deterministic in tests. */
export interface MemoryRepositoryOptions {
  /** Supplies the current time. */
  now?: () => Date;
  /** Supplies a new unique id. */
  newId?: () => string;
}

/** A repository that keeps records in a Map. Used for mock mode, tests, CI and screenshots. */
export class MemoryRepository<T extends OwnedRecord> implements Repository<T> {
  private readonly records = new Map<string, T>();
  private readonly now: () => Date;
  private readonly newId: () => string;

  /** Creates an empty repository. */
  constructor(options: MemoryRepositoryOptions = {}) {
    this.now = options.now ?? (() => new Date());
    this.newId = options.newId ?? randomUUID;
  }

  private isLive(record: T): boolean {
    return record.expiresAt === null || Date.parse(record.expiresAt) > this.now().getTime();
  }

  /** The owner's record with this id, if it exists and has not expired. */
  private ownedLive(ownerId: string, id: string): T | undefined {
    const record = this.records.get(id);
    return record && record.ownerId === ownerId && this.isLive(record) ? record : undefined;
  }

  /** Stores a new record for the owner. */
  async create(ownerId: string, data: NewRecord<T>, options: CreateOptions = {}): Promise<T> {
    const stamp = this.now().toISOString();
    // The generated fields come last so a stray `id` or `ownerId` in `data` is overwritten.
    const record = {
      ...structuredClone(data),
      id: this.newId(),
      ownerId,
      createdAt: stamp,
      updatedAt: stamp,
      expiresAt: options.expiresAt ?? null,
    } as T;
    this.records.set(record.id, record);
    return structuredClone(record);
  }

  /** Returns the owner's record with this id, or null. */
  async findById(ownerId: string, id: string): Promise<T | null> {
    const record = this.ownedLive(ownerId, id);
    return record ? structuredClone(record) : null;
  }

  /** Counts the owner's records that have not expired. */
  async count(ownerId: string): Promise<number> {
    return (await this.list(ownerId)).length;
  }

  /** Returns all of the owner's records that have not expired, oldest first. */
  async list(ownerId: string): Promise<T[]> {
    const owned = [...this.records.values()].filter(
      (record) => record.ownerId === ownerId && this.isLive(record),
    );
    return structuredClone(owned);
  }

  /** Applies changes to the owner's record. */
  async update(ownerId: string, id: string, changes: RecordChanges<T>): Promise<T | null> {
    const existing = this.ownedLive(ownerId, id);
    if (!existing) return null;
    // The protected fields come last so a body that names them cannot move, backdate or
    // un-expire a record.
    const updated = {
      ...existing,
      ...structuredClone(changes),
      id: existing.id,
      ownerId: existing.ownerId,
      createdAt: existing.createdAt,
      updatedAt: this.now().toISOString(),
      expiresAt: existing.expiresAt,
    } as T;
    this.records.set(id, updated);
    return structuredClone(updated);
  }

  /** Deletes the owner's record. */
  async remove(ownerId: string, id: string): Promise<boolean> {
    return this.ownedLive(ownerId, id) ? this.records.delete(id) : false;
  }

  /** Deletes everything the owner has. */
  async removeAllOwnedBy(ownerId: string): Promise<number> {
    let removed = 0;
    for (const [id, record] of this.records) {
      if (record.ownerId === ownerId) {
        this.records.delete(id);
        removed += 1;
      }
    }
    return removed;
  }

  /** Makes the owner's expiring records permanent. */
  async keepAllOwnedBy(ownerId: string): Promise<number> {
    let kept = 0;
    for (const [id, record] of this.records) {
      if (record.ownerId === ownerId && record.expiresAt !== null && this.isLive(record)) {
        this.records.set(id, { ...record, expiresAt: null });
        kept += 1;
      }
    }
    return kept;
  }
}

/** A user repository that keeps users in a Map. It never deletes expired guests by itself. */
export class MemoryUserRepository implements UserRepository {
  private readonly users = new Map<string, UserRecord>();
  private readonly now: () => Date;
  private readonly newId: () => string;

  /** Creates an empty repository. */
  constructor(options: MemoryRepositoryOptions = {}) {
    this.now = options.now ?? (() => new Date());
    this.newId = options.newId ?? randomUUID;
  }

  /** Creates a guest that expires at the given time. */
  async createGuest(expiresAt: string): Promise<UserRecord> {
    const stamp = this.now().toISOString();
    const user: UserRecord = {
      id: this.newId(),
      email: null,
      passwordHash: null,
      isGuest: true,
      expiresAt,
      createdAt: stamp,
      updatedAt: stamp,
    };
    this.users.set(user.id, user);
    return structuredClone(user);
  }

  /** Creates a registered account. */
  async createAccount(account: NewAccount): Promise<UserRecord> {
    const email = normaliseEmail(account.email);
    if (this.emailTaken(email, null)) throw new DuplicateEmailError();
    const stamp = this.now().toISOString();
    const user: UserRecord = {
      id: this.newId(),
      email,
      passwordHash: account.passwordHash,
      isGuest: false,
      expiresAt: null,
      createdAt: stamp,
      updatedAt: stamp,
    };
    this.users.set(user.id, user);
    return structuredClone(user);
  }

  /** Returns the user with this id, or null. */
  async findById(id: string): Promise<UserRecord | null> {
    const user = this.users.get(id);
    return user ? structuredClone(user) : null;
  }

  /** Returns the account with this email, or null. */
  async findByEmail(email: string): Promise<UserRecord | null> {
    const wanted = normaliseEmail(email);
    for (const user of this.users.values()) {
      if (user.email === wanted) return structuredClone(user);
    }
    return null;
  }

  /** Turns a guest into an account, keeping its id. */
  async convertGuest(id: string, account: NewAccount): Promise<UserRecord | null> {
    const guest = this.users.get(id);
    if (!guest?.isGuest) return null;
    const email = normaliseEmail(account.email);
    if (this.emailTaken(email, id)) throw new DuplicateEmailError();
    const converted: UserRecord = {
      ...guest,
      email,
      passwordHash: account.passwordHash,
      isGuest: false,
      expiresAt: null,
      updatedAt: this.now().toISOString(),
    };
    this.users.set(id, converted);
    return structuredClone(converted);
  }

  private emailTaken(email: string, exceptId: string | null): boolean {
    for (const user of this.users.values()) {
      if (user.email === email && user.id !== exceptId) return true;
    }
    return false;
  }
}

/** Creates the in-memory store. */
export function createMemoryStore(options: MemoryRepositoryOptions = {}): Store {
  return {
    kind: 'memory',
    users: new MemoryUserRepository(options),
    deals: new MemoryRepository<SavedDeal>(options),
    properties: new MemoryRepository<Property>(options),
    ping: () => Promise.resolve(),
    close: () => Promise.resolve(),
  };
}
