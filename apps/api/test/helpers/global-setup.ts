import { Pool } from 'pg';
import { createDb, createPool } from '../../src/db';
import { migrateToLatest } from '../../src/db/migrator';

const ADMIN_URL =
  process.env.TEST_ADMIN_DATABASE_URL ??
  'postgres://postgres:postgres@localhost:5432/postgres';
const TEST_URL =
  process.env.TEST_DATABASE_URL ??
  'postgres://postgres:postgres@localhost:5432/concentrate-quiz-test';

export default async function globalSetup(): Promise<void> {
  const admin = new Pool({ connectionString: ADMIN_URL });
  try {
    await admin.query('create database "concentrate-quiz-test"');
  } catch {
    // Database already exists — fine.
  }
  await admin.end();

  const db = createDb(createPool(TEST_URL));
  const { error } = await migrateToLatest(db);
  await db.destroy();
  if (error) {
    throw error;
  }
}
