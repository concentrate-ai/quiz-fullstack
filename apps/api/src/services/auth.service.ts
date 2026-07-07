import type { AppContext } from '../context';
import type { OAuthProfile } from '../auth/oauth';
import type { User } from '../db/types';
import { verifyPassword } from '../auth/password';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../auth/jwt';
import {
  isRefreshSessionValid,
  revokeRefreshSession,
  storeRefreshSession,
} from '../auth/session';
import { ForbiddenError, UnauthorizedError } from '../errors';
import {
  findUserByEmail,
  findUserById,
  findUserByOAuth,
  normalizeEmail,
} from './users.repo';
import { toPublicUser, type PublicUser } from './mappers';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResult {
  user: PublicUser;
  tokens: AuthTokens;
}

function assertActive(user: User): void {
  if (user.status === 'suspended') {
    throw new ForbiddenError('This account has been suspended');
  }
}

async function issueTokens(ctx: AppContext, user: User): Promise<AuthTokens> {
  const accessToken = signAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });
  const { token: refreshToken, jti } = signRefreshToken(user.id);
  await storeRefreshSession(ctx.redis, user.id, jti);
  return { accessToken, refreshToken };
}

export async function loginWithPassword(
  ctx: AppContext,
  email: string,
  password: string
): Promise<AuthResult> {
  const user = await findUserByEmail(ctx, email);
  const ok = await verifyPassword(password, user?.password_hash ?? null);
  if (!user || !ok) {
    throw new UnauthorizedError('Invalid email or password');
  }
  assertActive(user);
  const tokens = await issueTokens(ctx, user);
  return { user: toPublicUser(user), tokens };
}

export async function loginWithOAuth(
  ctx: AppContext,
  profile: OAuthProfile
): Promise<AuthResult> {
  let user = await findUserByOAuth(ctx, profile.provider, profile.subject);

  if (!user) {
    const existing = await findUserByEmail(ctx, profile.email);
    user = existing
      ? await ctx.db
          .updateTable('users')
          .set({
            oauth_provider: profile.provider,
            oauth_subject: profile.subject,
            updated_at: new Date(),
          })
          .where('id', '=', existing.id)
          .returningAll()
          .executeTakeFirstOrThrow()
      : await ctx.db
          .insertInto('users')
          .values({
            email: normalizeEmail(profile.email),
            name: profile.name,
            role: 'student',
            status: 'active',
            oauth_provider: profile.provider,
            oauth_subject: profile.subject,
          })
          .returningAll()
          .executeTakeFirstOrThrow();
  }

  assertActive(user);
  const tokens = await issueTokens(ctx, user);
  return { user: toPublicUser(user), tokens };
}

export async function refreshSession(
  ctx: AppContext,
  refreshToken: string
): Promise<AuthResult> {
  const claims = verifyRefreshToken(refreshToken);
  if (!(await isRefreshSessionValid(ctx.redis, claims.sub, claims.jti))) {
    throw new UnauthorizedError('Refresh session has expired');
  }

  const user = await findUserById(ctx, claims.sub);
  if (!user) {
    await revokeRefreshSession(ctx.redis, claims.sub, claims.jti);
    throw new UnauthorizedError('User no longer exists');
  }
  assertActive(user);

  // Rotate: the presented refresh token is single-use.
  await revokeRefreshSession(ctx.redis, claims.sub, claims.jti);
  const tokens = await issueTokens(ctx, user);
  return { user: toPublicUser(user), tokens };
}

export async function logout(
  ctx: AppContext,
  refreshToken: string | undefined
): Promise<void> {
  if (!refreshToken) return;
  try {
    const claims = verifyRefreshToken(refreshToken);
    await revokeRefreshSession(ctx.redis, claims.sub, claims.jti);
  } catch {
    // Token already invalid/expired — nothing to revoke.
  }
}
