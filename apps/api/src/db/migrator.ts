import {
  Migrator,
  type MigrationProvider,
  type MigrationResultSet,
} from 'kysely';
import { migrations } from './migrations';
import type { DB } from './index';

class StaticMigrationProvider implements MigrationProvider {
  async getMigrations() {
    return migrations;
  }
}

export function createMigrator(db: DB): Migrator {
  return new Migrator({ db, provider: new StaticMigrationProvider() });
}

export function migrateToLatest(db: DB): Promise<MigrationResultSet> {
  return createMigrator(db).migrateToLatest();
}

export function migrateDown(db: DB): Promise<MigrationResultSet> {
  return createMigrator(db).migrateDown();
}
