import { randomUUID } from 'node:crypto';
import type { NewRecord, OwnedRecord, RecordChanges, Repository, Store } from './types.js';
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

  /** Stores a new record for the owner. */
  create(ownerId: string, data: NewRecord<T>): Promise<T> {
    const stamp = this.now().toISOString();
    // The generated fields come last so a stray `id` or `ownerId` in `data` is overwritten.
    const record = {
      ...structuredClone(data),
      id: this.newId(),
      ownerId,
      createdAt: stamp,
      updatedAt: stamp,
    } as T;
    this.records.set(record.id, record);
    return Promise.resolve(structuredClone(record));
  }

  /** Returns the owner's record with this id, or null. */
  findById(ownerId: string, id: string): Promise<T | null> {
    const record = this.records.get(id);
    if (record?.ownerId !== ownerId) return Promise.resolve(null);
    return Promise.resolve(structuredClone(record));
  }

  /** Returns all of the owner's records, oldest first. */
  list(ownerId: string): Promise<T[]> {
    const owned = [...this.records.values()].filter((record) => record.ownerId === ownerId);
    return Promise.resolve(structuredClone(owned));
  }

  /** Applies changes to the owner's record. */
  update(ownerId: string, id: string, changes: RecordChanges<T>): Promise<T | null> {
    const existing = this.records.get(id);
    if (existing?.ownerId !== ownerId) return Promise.resolve(null);
    // The protected fields come last so a body that names them cannot move or backdate a record.
    const updated = {
      ...existing,
      ...structuredClone(changes),
      id: existing.id,
      ownerId: existing.ownerId,
      createdAt: existing.createdAt,
      updatedAt: this.now().toISOString(),
    } as T;
    this.records.set(id, updated);
    return Promise.resolve(structuredClone(updated));
  }

  /** Deletes the owner's record. */
  remove(ownerId: string, id: string): Promise<boolean> {
    const existing = this.records.get(id);
    if (existing?.ownerId !== ownerId) return Promise.resolve(false);
    return Promise.resolve(this.records.delete(id));
  }

  /** Deletes everything the owner has. */
  removeAllOwnedBy(ownerId: string): Promise<number> {
    let removed = 0;
    for (const [id, record] of this.records) {
      if (record.ownerId === ownerId) {
        this.records.delete(id);
        removed += 1;
      }
    }
    return Promise.resolve(removed);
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
    ping: () => Promise.resolve(),
    close: () => Promise.resolve(),
  };
}
