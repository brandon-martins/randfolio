import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { DuplicateEmailError, type UserRepository } from '../../src/store/users.js';

const inOneDay = () => new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
const uniqueEmail = () => `${randomUUID()}@Example.com`;

/** The behaviour every user repository must have, so memory and MongoDB are interchangeable. */
export function describeUserRepository(name: string, getRepository: () => UserRepository): void {
  describe(`${name} user repository`, () => {
    it('creates a guest with an expiry and no email or hash', async () => {
      const expiresAt = inOneDay();
      const guest = await getRepository().createGuest(expiresAt);
      expect(guest).toMatchObject({
        email: null,
        passwordHash: null,
        isGuest: true,
        expiresAt,
      });
      expect(guest.id).toMatch(/\S/);
      expect(new Date(guest.createdAt).toISOString()).toBe(guest.createdAt);
    });

    it('lets many guests exist at once', async () => {
      const users = getRepository();
      const ids = await Promise.all([1, 2, 3].map(() => users.createGuest(inOneDay())));
      expect(new Set(ids.map((guest) => guest.id)).size).toBe(3);
    });

    it('creates an account with a lower-case email and no expiry', async () => {
      const email = uniqueEmail();
      const user = await getRepository().createAccount({ email, passwordHash: 'hash-1' });
      expect(user).toMatchObject({
        email: email.toLowerCase(),
        passwordHash: 'hash-1',
        isGuest: false,
        expiresAt: null,
      });
    });

    it('rejects a second account with the same email, ignoring case', async () => {
      const users = getRepository();
      const email = uniqueEmail();
      await users.createAccount({ email, passwordHash: 'a' });
      await expect(
        users.createAccount({ email: email.toUpperCase(), passwordHash: 'b' }),
      ).rejects.toBeInstanceOf(DuplicateEmailError);
    });

    it('finds a user by id, and returns null for unknown or malformed ids', async () => {
      const users = getRepository();
      const guest = await users.createGuest(inOneDay());
      expect(await users.findById(guest.id)).toEqual(guest);
      expect(await users.findById('0123456789abcdef01234567')).toBeNull();
      expect(await users.findById('not an id')).toBeNull();
      expect(await users.findById('')).toBeNull();
    });

    it('finds an account by email, ignoring case, and never finds a guest', async () => {
      const users = getRepository();
      const email = uniqueEmail();
      const account = await users.createAccount({ email, passwordHash: 'h' });
      expect(await users.findByEmail(email.toUpperCase())).toEqual(account);
      expect(await users.findByEmail(uniqueEmail())).toBeNull();
    });

    it('turns a guest into an account and keeps its id', async () => {
      const users = getRepository();
      const guest = await users.createGuest(inOneDay());
      const email = uniqueEmail();
      const account = await users.convertGuest(guest.id, { email, passwordHash: 'h2' });
      expect(account).toMatchObject({
        id: guest.id,
        email: email.toLowerCase(),
        passwordHash: 'h2',
        isGuest: false,
        expiresAt: null,
      });
      expect(await users.findById(guest.id)).toEqual(account);
      expect(await users.findByEmail(email)).toEqual(account);
    });

    it('converts a guest only once', async () => {
      const users = getRepository();
      const guest = await users.createGuest(inOneDay());
      await users.convertGuest(guest.id, { email: uniqueEmail(), passwordHash: 'h' });
      expect(
        await users.convertGuest(guest.id, { email: uniqueEmail(), passwordHash: 'h' }),
      ).toBeNull();
    });

    it('does not convert an account or an unknown id', async () => {
      const users = getRepository();
      const account = await users.createAccount({ email: uniqueEmail(), passwordHash: 'h' });
      const other = { email: uniqueEmail(), passwordHash: 'x' };
      expect(await users.convertGuest(account.id, other)).toBeNull();
      expect(await users.convertGuest('0123456789abcdef01234567', other)).toBeNull();
      expect(await users.convertGuest('not an id', other)).toBeNull();
    });

    it('refuses to convert a guest to an email that is taken, and leaves the guest alone', async () => {
      const users = getRepository();
      const email = uniqueEmail();
      await users.createAccount({ email, passwordHash: 'h' });
      const guest = await users.createGuest(inOneDay());
      await expect(
        users.convertGuest(guest.id, { email, passwordHash: 'x' }),
      ).rejects.toBeInstanceOf(DuplicateEmailError);
      expect(await users.findById(guest.id)).toEqual(guest);
    });
  });
}
