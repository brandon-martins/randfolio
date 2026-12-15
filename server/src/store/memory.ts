import { randomUUID } from 'node:crypto';
import type { NewRecord, OwnedRecord, RecordChanges, Repository, Store } from './types.js';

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

/** Creates the in-memory store. It has no repositories yet; later pull requests add them. */
export function createMemoryStore(): Store {
  return {
    kind: 'memory',
    ping: () => Promise.resolve(),
    close: () => Promise.resolve(),
  };
}
