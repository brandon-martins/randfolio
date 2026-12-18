import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { OwnedRecord, Repository } from '../../src/store/types.js';

/** A small record kind for testing the repositories without any product rules. */
export interface Note extends OwnedRecord {
  title: string;
  tags: string[];
  nested: { level: number };
}

const owner = () => `owner-${randomUUID()}`;
const note = (title = 'A note') => ({ title, tags: ['a'], nested: { level: 1 } });
const inMinutes = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The behaviour every repository must have, so memory and MongoDB are interchangeable. */
export function describeRepository(name: string, getRepository: () => Repository<Note>): void {
  describe(`${name} repository`, () => {
    it('creates a record with generated fields and no expiry', async () => {
      const ann = owner();
      const created = await getRepository().create(ann, note('First'));
      expect(created).toMatchObject({
        ownerId: ann,
        title: 'First',
        tags: ['a'],
        nested: { level: 1 },
        expiresAt: null,
      });
      expect(created.id).toMatch(/\S/);
      expect(new Date(created.createdAt).toISOString()).toBe(created.createdAt);
      expect(new Date(created.updatedAt).toISOString()).toBe(created.updatedAt);
    });

    it('ignores fields the database owns when they are smuggled into the data', async () => {
      const ann = owner();
      const sneaky = {
        ...note(),
        id: 'mine',
        _id: '0123456789abcdef01234567',
        ownerId: 'bob',
        createdAt: '2000-01-01T00:00:00.000Z',
        expiresAt: '2000-01-01T00:00:00.000Z',
      } as never;
      const created = await getRepository().create(ann, sneaky);
      expect(created.id).not.toBe('mine');
      expect(created.id).not.toBe('0123456789abcdef01234567');
      expect(created.ownerId).toBe(ann);
      expect(created.createdAt).not.toBe('2000-01-01T00:00:00.000Z');
      expect(created.expiresAt).toBeNull();
      expect(await getRepository().findById(ann, created.id)).not.toBeNull();
    });

    it('finds a record for its owner only, and null for unknown or malformed ids', async () => {
      const repo = getRepository();
      const ann = owner();
      const created = await repo.create(ann, note());
      expect(await repo.findById(ann, created.id)).toEqual(created);
      expect(await repo.findById(owner(), created.id)).toBeNull();
      expect(await repo.findById(ann, '0123456789abcdef01234567')).toBeNull();
      expect(await repo.findById(ann, 'not an id')).toBeNull();
      expect(await repo.findById(ann, '')).toBeNull();
    });

    it("lists only the owner's records, oldest first, and counts them", async () => {
      const repo = getRepository();
      const ann = owner();
      const bob = owner();
      await repo.create(ann, note('A1'));
      await repo.create(bob, note('B1'));
      await repo.create(ann, note('A2'));
      await repo.create(ann, note('A3'));
      expect((await repo.list(ann)).map((n) => n.title)).toEqual(['A1', 'A2', 'A3']);
      expect(await repo.count(ann)).toBe(3);
      expect(await repo.count(bob)).toBe(1);
      expect(await repo.list(owner())).toEqual([]);
      expect(await repo.count(owner())).toBe(0);
    });

    it('updates the given fields and moves updatedAt on', async () => {
      const repo = getRepository();
      const ann = owner();
      const created = await repo.create(ann, note('Old'));
      await pause(5);
      const updated = await repo.update(ann, created.id, { title: 'New' });
      expect(updated).toMatchObject({ title: 'New', tags: ['a'], nested: { level: 1 } });
      expect(updated?.createdAt).toBe(created.createdAt);
      expect(Date.parse(updated?.updatedAt ?? '')).toBeGreaterThan(Date.parse(created.updatedAt));
      expect(await repo.findById(ann, created.id)).toEqual(updated);
    });

    it('replaces a nested object whole when it is changed', async () => {
      const repo = getRepository();
      const ann = owner();
      const created = await repo.create(ann, note());
      const updated = await repo.update(ann, created.id, { nested: { level: 7 } });
      expect(updated?.nested).toEqual({ level: 7 });
    });

    it('cannot change the id, owner, creation time or expiry through an update', async () => {
      const repo = getRepository();
      const ann = owner();
      const created = await repo.create(ann, note(), { expiresAt: inMinutes(60) });
      const attack = {
        title: 'Changed',
        ownerId: 'bob',
        id: 'other',
        createdAt: '2000-01-01T00:00:00.000Z',
        expiresAt: null,
      } as never;
      const updated = await repo.update(ann, created.id, attack);
      expect(updated).toMatchObject({
        title: 'Changed',
        id: created.id,
        ownerId: ann,
        createdAt: created.createdAt,
        expiresAt: created.expiresAt,
      });
      expect(await repo.findById('bob', created.id)).toBeNull();
    });

    it('does not update, or reveal, another owner record or a missing one', async () => {
      const repo = getRepository();
      const ann = owner();
      const created = await repo.create(ann, note('Mine'));
      expect(await repo.update(owner(), created.id, { title: 'Hijacked' })).toBeNull();
      expect(await repo.update(ann, '0123456789abcdef01234567', { title: 'x' })).toBeNull();
      expect(await repo.update(ann, 'not an id', { title: 'x' })).toBeNull();
      expect((await repo.findById(ann, created.id))?.title).toBe('Mine');
    });

    it('removes only the owner record', async () => {
      const repo = getRepository();
      const ann = owner();
      const created = await repo.create(ann, note());
      expect(await repo.remove(owner(), created.id)).toBe(false);
      expect(await repo.remove(ann, 'not an id')).toBe(false);
      expect(await repo.remove(ann, created.id)).toBe(true);
      expect(await repo.remove(ann, created.id)).toBe(false);
      expect(await repo.findById(ann, created.id)).toBeNull();
    });

    it('removes everything an owner has and nothing else', async () => {
      const repo = getRepository();
      const ann = owner();
      const bob = owner();
      await repo.create(ann, note());
      await repo.create(ann, note());
      await repo.create(bob, note());
      expect(await repo.removeAllOwnedBy(ann)).toBe(2);
      expect(await repo.list(ann)).toEqual([]);
      expect(await repo.list(bob)).toHaveLength(1);
      expect(await repo.removeAllOwnedBy(ann)).toBe(0);
    });

    it('keeps stored data apart from objects the caller holds', async () => {
      const repo = getRepository();
      const ann = owner();
      const input = note();
      const created = await repo.create(ann, input);
      input.tags.push('changed after create');
      created.tags.push('changed on the result');
      const stored = await repo.findById(ann, created.id);
      expect(stored?.tags).toEqual(['a']);
      stored?.tags.push('changed on a read');
      expect((await repo.findById(ann, created.id))?.tags).toEqual(['a']);
    });

    describe('expiry', () => {
      it('stores the expiry date and shows the record until then', async () => {
        const repo = getRepository();
        const ann = owner();
        const expiresAt = inMinutes(60);
        const created = await repo.create(ann, note(), { expiresAt });
        expect(created.expiresAt).toBe(expiresAt);
        expect(await repo.findById(ann, created.id)).toEqual(created);
        expect(await repo.count(ann)).toBe(1);
      });

      it('treats an expired record as if it did not exist, whatever the database holds', async () => {
        const repo = getRepository();
        const ann = owner();
        const gone = await repo.create(ann, note('Gone'), { expiresAt: inMinutes(-1) });
        await repo.create(ann, note('Kept'));
        expect(await repo.findById(ann, gone.id)).toBeNull();
        expect((await repo.list(ann)).map((n) => n.title)).toEqual(['Kept']);
        expect(await repo.count(ann)).toBe(1);
        expect(await repo.update(ann, gone.id, { title: 'Revived' })).toBeNull();
        expect(await repo.remove(ann, gone.id)).toBe(false);
      });

      it('makes expiring records permanent, and only the owner records', async () => {
        const repo = getRepository();
        const ann = owner();
        const bob = owner();
        const a1 = await repo.create(ann, note(), { expiresAt: inMinutes(60) });
        const a2 = await repo.create(ann, note(), { expiresAt: inMinutes(60) });
        await repo.create(ann, note());
        const b1 = await repo.create(bob, note(), { expiresAt: inMinutes(60) });
        expect(await repo.keepAllOwnedBy(ann)).toBe(2);
        expect((await repo.findById(ann, a1.id))?.expiresAt).toBeNull();
        expect((await repo.findById(ann, a2.id))?.expiresAt).toBeNull();
        expect((await repo.findById(bob, b1.id))?.expiresAt).toBe(b1.expiresAt);
        expect(await repo.keepAllOwnedBy(ann)).toBe(0);
      });

      it('does not bring an expired record back when its owner keeps their records', async () => {
        const repo = getRepository();
        const ann = owner();
        const gone = await repo.create(ann, note(), { expiresAt: inMinutes(-1) });
        expect(await repo.keepAllOwnedBy(ann)).toBe(0);
        expect(await repo.findById(ann, gone.id)).toBeNull();
        expect(await repo.count(ann)).toBe(0);
      });
    });
  });
}
