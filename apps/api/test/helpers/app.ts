import request from 'supertest';
import { sql } from 'kysely';
import type { FastifyInstance } from 'fastify';
import { createDb, createPool } from '../../src/db';
import { createRedis } from '../../src/redis';
import { buildApp } from '../../src/app';
import type { AppContext } from '../../src/context';

export interface TestHarness {
  app: FastifyInstance;
  ctx: AppContext;
}

export async function createHarness(): Promise<TestHarness> {
  const ctx: AppContext = { db: createDb(createPool()), redis: createRedis() };
  const app = await buildApp(ctx);
  await app.ready();
  return { app, ctx };
}

export async function destroyHarness(harness: TestHarness): Promise<void> {
  await harness.app.close();
  await harness.ctx.redis.quit();
  await harness.ctx.db.destroy();
}

// Wipes all tables and the isolated Redis db between tests.
export async function reset(ctx: AppContext): Promise<void> {
  await sql`truncate table submissions, assignments, enrollments, classes, users, teacher_groups restart identity cascade`.execute(
    ctx.db
  );
  await ctx.redis.flushdb();
}

export type Agent = ReturnType<typeof request.agent>;

export function agent(app: FastifyInstance): Agent {
  return request.agent(app.server);
}

// Logs in and returns a cookie-persisting supertest agent.
export async function login(
  app: FastifyInstance,
  email: string,
  password: string
): Promise<Agent> {
  const a = agent(app);
  await a.post('/api/auth/login').send({ email, password }).expect(200);
  return a;
}
