import Redis from 'ioredis';
import { env } from '../config/env';

export type RedisClient = Redis;

let client: Redis | null = null;

export function createRedis(url: string = env().REDIS_URL): Redis {
  return new Redis(url, {
    maxRetriesPerRequest: 2,
    enableReadyCheck: true,
    lazyConnect: false,
  });
}

// Process-wide singleton used by the running server.
export function getRedis(): Redis {
  if (!client) {
    client = createRedis();
  }
  return client;
}

export async function closeRedis(): Promise<void> {
  if (client) {
    await client.quit();
    client = null;
  }
}
