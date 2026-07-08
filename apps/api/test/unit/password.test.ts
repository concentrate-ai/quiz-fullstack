import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../../src/auth/password';

describe('password hashing', () => {
  it('hashes and verifies a correct password', async () => {
    const hash = await hashPassword('Password123!');
    expect(hash).toMatch(/^scrypt\$[0-9a-f]+\$[0-9a-f]+$/);
    expect(await verifyPassword('Password123!', hash)).toBe(true);
  });

  it('rejects an incorrect password', async () => {
    const hash = await hashPassword('Password123!');
    expect(await verifyPassword('WrongPass9!', hash)).toBe(false);
  });

  it('throws for passwords shorter than 8 characters', async () => {
    await expect(hashPassword('short')).rejects.toThrow(/at least 8/);
  });

  it('returns false for null or malformed stored hashes', async () => {
    expect(await verifyPassword('x', null)).toBe(false);
    expect(await verifyPassword('x', 'plaintext')).toBe(false);
    expect(await verifyPassword('x', 'scrypt$onlyone')).toBe(false);
    expect(await verifyPassword('x', 'bcrypt$salt$hash')).toBe(false);
    expect(await verifyPassword('x', 'scrypt$salt$00')).toBe(false);
    expect(await verifyPassword('x', 'scrypt$salt$')).toBe(false);
    expect(await verifyPassword('x', 'scrypt$$hash')).toBe(false);
  });
});
