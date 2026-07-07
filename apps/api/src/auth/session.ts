import { env } from '../config/env';
import type { RedisClient } from '../redis';

// Refresh-token sessions are tracked server-side in Redis so that logout and
// account suspension can revoke a refresh token immediately — the JWT alone is
// stateless and could otherwise be replayed until expiry.
const sessionKey = (userId: string, jti: string): string =>
  `refresh:${userId}:${jti}`;

export async function storeRefreshSession(
  redis: RedisClient,
  userId: string,
  jti: string
): Promise<void> {
  await redis.set(sessionKey(userId, jti), '1', 'EX', env().JWT_REFRESH_TTL);
}

export async function isRefreshSessionValid(
  redis: RedisClient,
  userId: string,
  jti: string
): Promise<boolean> {
  return (await redis.exists(sessionKey(userId, jti))) === 1;
}

export async function revokeRefreshSession(
  redis: RedisClient,
  userId: string,
  jti: string
): Promise<void> {
  await redis.del(sessionKey(userId, jti));
}

export async function revokeAllSessions(
  redis: RedisClient,
  userId: string
): Promise<void> {
  const keys = await redis.keys(`refresh:${userId}:*`);
  if (keys.length > 0) {
    await redis.del(...keys);
  }
}
