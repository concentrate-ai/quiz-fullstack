import { closeDb, getDb } from './index';
import { createMigrator } from './migrator';

async function main(): Promise<void> {
  const direction = process.argv[2] ?? 'up';
  const db = getDb();
  const migrator = createMigrator(db);

  const { error, results } =
    direction === 'down'
      ? await migrator.migrateDown()
      : await migrator.migrateToLatest();

  for (const result of results ?? []) {
    if (result.status === 'Success') {
      console.log(`✓ ${result.direction} "${result.migrationName}"`);
    } else if (result.status === 'Error') {
      console.error(`✗ failed "${result.migrationName}"`);
    }
  }

  if (error) {
    console.error('Migration failed:', error);
    await closeDb();
    process.exit(1);
  }

  console.log('Migrations complete.');
  await closeDb();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
