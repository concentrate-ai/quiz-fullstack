import { describe, expect, it } from 'vitest';
import {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '../../src/auth/jwt';
import { UnauthorizedError } from '../../src/errors';

describe('jwt', () => {
  it('signs and verifies an access token', () => {
    const token = signAccessToken({
      sub: 'user-1',
      email: 'a@b.com',
      role: 'teacher',
    });
    const claims = verifyAccessToken(token);
    expect(claims.sub).toBe('user-1');
    expect(claims.role).toBe('teacher');
    expect(claims.email).toBe('a@b.com');
  });

  it('rejects a garbage access token', () => {
    expect(() => verifyAccessToken('not-a-token')).toThrow(UnauthorizedError);
  });

  it('does not accept a refresh token as an access token', () => {
    const { token } = signRefreshToken('user-1');
    expect(() => verifyAccessToken(token)).toThrow(UnauthorizedError);
  });

  it('signs a refresh token carrying a jti', () => {
    const { token, jti } = signRefreshToken('user-9');
    const claims = verifyRefreshToken(token);
    expect(claims.sub).toBe('user-9');
    expect(claims.jti).toBe(jti);
  });

  it('rejects an invalid refresh token', () => {
    expect(() => verifyRefreshToken('bad')).toThrow(UnauthorizedError);
  });
});
