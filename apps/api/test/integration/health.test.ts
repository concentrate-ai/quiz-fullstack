import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  agent,
  createHarness,
  destroyHarness,
  type TestHarness,
} from '../helpers/app';
import { createDb, createPool } from '../../src/db';
import { createRedis } from '../../src/redis';
import { buildApp } from '../../src/app';

let h: TestHarness;

beforeAll(async () => {
  h = await createHarness();
});
afterAll(async () => {
  await destroyHarness(h);
});

describe('health', () => {
  it('reports liveness', async () => {
    const res = await agent(h.app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('reports readiness when dependencies are up', async () => {
    const res = await agent(h.app).get('/health/ready');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ready');
  });

  it('reports 503 when a dependency is unreachable', async () => {
    const ctx = { db: createDb(createPool()), redis: createRedis() };
    const app = await buildApp(ctx);
    await app.ready();
    await ctx.redis.quit(); // break the redis dependency
    const res = await agent(app).get('/health/ready');
    expect(res.status).toBe(503);
    await app.close();
    await ctx.db.destroy();
  });
});
