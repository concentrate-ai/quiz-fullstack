import { buildApp } from './app';
import { env } from './config/env';
import { closeDb, getDb } from './db';
import { closeRedis, getRedis } from './redis';
import { migrateToLatest } from './db/migrator';

async function main(): Promise<void> {
  const e = env();
  const db = getDb();
  const redis = getRedis();

  // Apply pending migrations on boot so a fresh container is ready to serve.
  const { error } = await migrateToLatest(db);
  if (error) {
    console.error('Migration failed on startup:', error);
    process.exit(1);
  }

  const app = await buildApp({ db, redis });
  await app.listen({ host: e.API_HOST, port: e.API_PORT });

  const shutdown = async (signal: string): Promise<void> => {
    app.log.info(`Received ${signal}, shutting down...`);
    await app.close();
    await closeRedis();
    await closeDb();
    process.exit(0);
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
