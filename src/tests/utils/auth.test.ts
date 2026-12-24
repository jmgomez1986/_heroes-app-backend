import { describe, it, expect } from 'vitest';
import { comparePassword, hashPassword } from '../../utils/auth';

describe('password hashing', () => {
  it('hashes a password and verifies it with compare', async () => {
    const hash = await hashPassword('MiPassword123!');

    expect(hash).toMatch(/^\$2[aby]\$12\$/);
    expect(await comparePassword('MiPassword123!', hash)).toBe(true);
    expect(await comparePassword('otra-password', hash)).toBe(false);
  });

  it('generates a different hash for the same password (unique salt)', async () => {
    const a = await hashPassword('MiPassword123!');
    const b = await hashPassword('MiPassword123!');

    expect(a).not.toBe(b);
    expect(await comparePassword('MiPassword123!', a)).toBe(true);
    expect(await comparePassword('MiPassword123!', b)).toBe(true);
  });

  it('rejects passwords longer than bcrypt 72-byte limit', async () => {
    await expect(hashPassword('a'.repeat(73))).rejects.toThrow(/72 bytes/);
  });
});
