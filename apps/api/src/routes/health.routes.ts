import { sql } from 'kysely';
import type { FastifyInstance } from 'fastify';

export async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get('/health', async () => ({ status: 'ok' }));

  // Readiness — dependencies are reachable.
  app.get('/health/ready', async (_request, reply) => {
    try {
      await sql`select 1`.execute(app.db);
      await app.redis.ping();
      return { status: 'ready' };
    } catch {
      return reply.code(503).send({ status: 'unavailable' });
    }
  });
}
