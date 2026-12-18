import { beforeEach, describe, expect, it } from 'vitest';
import { MemoryRepository } from '../src/store/memory.js';
import type { OwnedRecord } from '../src/store/types.js';

interface Note extends OwnedRecord {
  title: string;
  tags: string[];
}

describe('MemoryRepository', () => {
  let clock: number;
  let counter: number;
  let notes: MemoryRepository<Note>;

  beforeEach(() => {
    clock = Date.UTC(2026, 11, 14, 10, 0, 0);
    counter = 0;
    notes = new MemoryRepository<Note>({
      now: () => new Date(clock),
      newId: () => `id-${(counter += 1)}`,
    });
  });

  it('creates a record with generated fields', async () => {
    const note = await notes.create('ann', { title: 'First', tags: [] });
    expect(note).toEqual({
      id: 'id-1',
      ownerId: 'ann',
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
      expiresAt: null,
      title: 'First',
      tags: [],
    });
  });

  it('ignores an id or owner smuggled into the data', async () => {
    const sneaky = { title: 'x', tags: [], id: 'mine', ownerId: 'bob' } as never;
    const note = await notes.create('ann', sneaky);
    expect(note.id).toBe('id-1');
    expect(note.ownerId).toBe('ann');
  });

  it('finds a record by id for its owner only', async () => {
    const note = await notes.create('ann', { title: 'Private', tags: [] });
    expect(await notes.findById('ann', note.id)).toEqual(note);
    expect(await notes.findById('bob', note.id)).toBeNull();
    expect(await notes.findById('ann', 'missing')).toBeNull();
  });

  it('lists only the owner records, oldest first', async () => {
    await notes.create('ann', { title: 'A1', tags: [] });
    await notes.create('bob', { title: 'B1', tags: [] });
    await notes.create('ann', { title: 'A2', tags: [] });
    const titles = (await notes.list('ann')).map((note) => note.title);
    expect(titles).toEqual(['A1', 'A2']);
    expect(await notes.list('nobody')).toEqual([]);
  });

  it('updates the given fields and moves updatedAt on', async () => {
    const note = await notes.create('ann', { title: 'Old', tags: ['a'] });
    clock += 60_000;
    const updated = await notes.update('ann', note.id, { title: 'New' });
    expect(updated).toMatchObject({ title: 'New', tags: ['a'] });
    expect(updated?.createdAt).toBe('2026-12-14T10:00:00.000Z');
    expect(updated?.updatedAt).toBe('2026-12-14T10:01:00.000Z');
  });

  it('cannot change the owner, id or creation time through an update', async () => {
    const note = await notes.create('ann', { title: 'Mine', tags: [] });
    const attack = { ownerId: 'bob', id: 'other', createdAt: '2000-01-01T00:00:00.000Z' } as never;
    const updated = await notes.update('ann', note.id, attack);
    expect(updated).toMatchObject({ id: note.id, ownerId: 'ann', createdAt: note.createdAt });
    expect(await notes.findById('bob', note.id)).toBeNull();
  });

  it('does not update, or reveal, another owner record', async () => {
    const note = await notes.create('ann', { title: 'Mine', tags: [] });
    expect(await notes.update('bob', note.id, { title: 'Hijacked' })).toBeNull();
    expect((await notes.findById('ann', note.id))?.title).toBe('Mine');
  });

  it('removes only the owner record', async () => {
    const note = await notes.create('ann', { title: 'Mine', tags: [] });
    expect(await notes.remove('bob', note.id)).toBe(false);
    expect(await notes.remove('ann', note.id)).toBe(true);
    expect(await notes.remove('ann', note.id)).toBe(false);
    expect(await notes.findById('ann', note.id)).toBeNull();
  });

  it('removes everything an owner has and nothing else', async () => {
    await notes.create('ann', { title: 'A1', tags: [] });
    await notes.create('ann', { title: 'A2', tags: [] });
    await notes.create('bob', { title: 'B1', tags: [] });
    expect(await notes.removeAllOwnedBy('ann')).toBe(2);
    expect(await notes.list('ann')).toEqual([]);
    expect(await notes.list('bob')).toHaveLength(1);
    expect(await notes.removeAllOwnedBy('ann')).toBe(0);
  });

  it('keeps stored data apart from objects the caller holds', async () => {
    const input = { title: 'Original', tags: ['a'] };
    const created = await notes.create('ann', input);
    input.tags.push('changed after create');
    created.tags.push('changed on the result');
    const stored = await notes.findById('ann', created.id);
    expect(stored?.tags).toEqual(['a']);
    stored?.tags.push('changed on a read');
    expect((await notes.findById('ann', created.id))?.tags).toEqual(['a']);
  });
});
