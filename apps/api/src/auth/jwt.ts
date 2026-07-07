import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env';
import { UnauthorizedError } from '../errors';
import type { UserRole } from '../db/types';

export interface AccessTokenClaims {
  sub: string;
  email: string;
  role: UserRole;
}

export interface RefreshTokenClaims {
  sub: string;
  jti: string;
}

const accessClaimsSchema = z.object({
  sub: z.string().min(1),
  email: z.string(),
  role: z.enum(['admin', 'teacher', 'student']),
});

const refreshClaimsSchema = z.object({
  sub: z.string().min(1),
  jti: z.string().min(1),
});

export function signAccessToken(claims: AccessTokenClaims): string {
  return jwt.sign(claims, env().JWT_ACCESS_SECRET, {
    expiresIn: env().JWT_ACCESS_TTL,
  });
}

// Returns the signed token plus the generated `jti` for server-side tracking.
export function signRefreshToken(userId: string): {
  token: string;
  jti: string;
} {
  const jti = randomUUID();
  const token = jwt.sign({ sub: userId, jti }, env().JWT_REFRESH_SECRET, {
    expiresIn: env().JWT_REFRESH_TTL,
  });
  return { token, jti };
}

export function verifyAccessToken(token: string): AccessTokenClaims {
  try {
    const decoded = jwt.verify(token, env().JWT_ACCESS_SECRET);
    return accessClaimsSchema.parse(decoded);
  } catch {
    throw new UnauthorizedError('Invalid or expired access token');
  }
}

export function verifyRefreshToken(token: string): RefreshTokenClaims {
  try {
    const decoded = jwt.verify(token, env().JWT_REFRESH_SECRET);
    return refreshClaimsSchema.parse(decoded);
  } catch {
    throw new UnauthorizedError('Invalid or expired refresh token');
  }
}
