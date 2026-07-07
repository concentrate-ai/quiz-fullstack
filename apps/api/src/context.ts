import type { DB } from './db';
import type { RedisClient } from './redis';

export interface AppContext {
  db: DB;
  redis: RedisClient;
}
