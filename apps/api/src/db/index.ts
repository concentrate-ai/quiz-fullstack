import { Kysely, PostgresDialect } from 'kysely';
import { Pool, types } from 'pg';
import { env } from '../config/env';
import type { Database } from './types';

export type DB = Kysely<Database>;

types.setTypeParser(1700, (value) => (value === null ? null : Number(value)));
types.setTypeParser(20, (value) => Number(value));

export function createPool(
  connectionString: string = env().DATABASE_URL
): Pool {
  return new Pool({
    connectionString,
    max: env().isTest ? 4 : 10,
    idleTimeoutMillis: 30_000,
  });
}

export function createDb(pool: Pool): DB {
  return new Kysely<Database>({
    dialect: new PostgresDialect({ pool }),
  });
}

let poolInstance: Pool | null = null;
let dbInstance: DB | null = null;

// Process-wide singleton used by the running server.
export function getDb(): DB {
  if (!dbInstance) {
    poolInstance = createPool();
    dbInstance = createDb(poolInstance);
  }
  return dbInstance;
}

export async function closeDb(): Promise<void> {
  if (dbInstance) {
    await dbInstance.destroy();
    dbInstance = null;
    poolInstance = null;
  }
}
