import Fastify, { type FastifyInstance } from 'fastify';
import { z } from 'zod';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { registerErrorHandler } from '../../src/plugins/error-handler';
import { NotFoundError } from '../../src/errors';

function buildErrorApp(): FastifyInstance {
  const app = Fastify({ logger: false });
  registerErrorHandler(app);
  app.get('/app-error', async () => {
    throw new NotFoundError('nope');
  });
  app.get('/zod', async () => {
    z.object({ a: z.string() }).parse({});
    return {};
  });
  app.get('/boom', async () => {
    throw new Error('boom');
  });
  app.post('/echo', async (request) => request.body);
  return app;
}

describe('error handler', () => {
  let app: FastifyInstance;
  beforeAll(async () => {
    app = buildErrorApp();
    await app.ready();
  });
  afterAll(async () => {
    await app.close();
  });

  it('maps AppError to its status and code', async () => {
    const res = await app.inject({ method: 'GET', url: '/app-error' });
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('NOT_FOUND');
  });

  it('maps a raw ZodError to 422', async () => {
    const res = await app.inject({ method: 'GET', url: '/zod' });
    expect(res.statusCode).toBe(422);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('maps an unknown error to 500', async () => {
    const res = await app.inject({ method: 'GET', url: '/boom' });
    expect(res.statusCode).toBe(500);
    expect(res.json().error.code).toBe('INTERNAL_ERROR');
  });

  it('maps a fastify client error (bad JSON) to 4xx', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/echo',
      headers: { 'content-type': 'application/json' },
      payload: '{ not valid json',
    });
    expect(res.statusCode).toBe(400);
  });

  it('returns a structured 404 for unknown routes', async () => {
    const res = await app.inject({ method: 'GET', url: '/missing' });
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('NOT_FOUND');
  });
});
