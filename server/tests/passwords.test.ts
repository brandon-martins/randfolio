import { describe, expect, it } from 'vitest';
import { createPasswordHasher } from '../src/auth/passwords.js';
import { CHEAP_SCRYPT } from './support/app.js';

const hasher = createPasswordHasher(CHEAP_SCRYPT);

describe('password hasher', () => {
  it('accepts the right password and rejects a wrong one', async () => {
    const hash = await hasher.hash('correct horse battery');
    expect(await hasher.verify('correct horse battery', hash)).toBe(true);
    expect(await hasher.verify('correct horse batterz', hash)).toBe(false);
    expect(await hasher.verify('', hash)).toBe(false);
  });

  it('never contains the password and records its own settings', async () => {
    const hash = await hasher.hash('correct horse battery');
    expect(hash).not.toContain('correct');
    expect(hash.startsWith('scrypt$16$8$1$')).toBe(true);
  });

  it('uses a new salt every time', async () => {
    const [a, b] = await Promise.all([hasher.hash('same password'), hasher.hash('same password')]);
    expect(a).not.toBe(b);
  });

  it('verifies a hash made with other settings, using the settings the hash records', async () => {
    const stronger = createPasswordHasher({ N: 32, r: 8, p: 1 });
    const hash = await stronger.hash('pass phrase here');
    expect(await hasher.verify('pass phrase here', hash)).toBe(true);
  });

  it('treats visually identical Unicode passwords as the same', async () => {
    const hash = await hasher.hash('café society'); // é as one character
    expect(await hasher.verify('café society', hash)).toBe(true); // e then a combining accent
  });

  it.each([
    '',
    'plaintext',
    'scrypt$16$8$1$onlyfour',
    'bcrypt$16$8$1$c2FsdA$a2V5',
    'scrypt$15$8$1$c2FsdA$a2V5', // N is not a power of two
    'scrypt$4294967296$8$1$c2FsdA$a2V5', // N far over the limit
    'scrypt$16$8$1$c2FsdA$c2hvcnQ', // key of the wrong length
  ])('returns false, not an error, for the malformed hash %j', async (encoded) => {
    expect(await hasher.verify('anything', encoded)).toBe(false);
  });
});
