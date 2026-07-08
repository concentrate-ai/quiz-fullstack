import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  agent,
  createHarness,
  destroyHarness,
  login,
  reset,
  type TestHarness,
} from '../helpers/app';
import {
  createUser,
  deleteUser,
  setUserStatus,
} from '../../src/services/admin.service';
import { signAccessToken } from '../../src/auth/jwt';
import type { PublicUser } from '../../src/services/mappers';

let h: TestHarness;
let admin: PublicUser;

beforeAll(async () => {
  h = await createHarness();
});
afterAll(async () => {
  await destroyHarness(h);
});
beforeEach(async () => {
  await reset(h.ctx);
  admin = await createUser(h.ctx, {
    email: 'admin@test.dev',
    name: 'Admin',
    password: 'Password123!',
    role: 'admin',
  });
});

describe('auth routes', () => {
  it('logs in and sets an httpOnly cookie', async () => {
    const res = await agent(h.app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.dev', password: 'Password123!' });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('admin@test.dev');
    expect(res.body.user).not.toHaveProperty('password_hash');
    const cookies = (res.headers['set-cookie'] as unknown as string[]).join(
      ';'
    );
    expect(cookies).toContain('access_token');
    expect(cookies).toContain('HttpOnly');
  });

  it('rejects a wrong password', async () => {
    const res = await agent(h.app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.dev', password: 'wrong-password' });
    expect(res.status).toBe(401);
  });

  it('rejects an unknown email', async () => {
    const res = await agent(h.app)
      .post('/api/auth/login')
      .send({ email: 'ghost@test.dev', password: 'whatever9!' });
    expect(res.status).toBe(401);
  });

  it('validates the login body', async () => {
    const res = await agent(h.app)
      .post('/api/auth/login')
      .send({ email: 'not-an-email' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('requires authentication for /me', async () => {
    const res = await agent(h.app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('returns the current user when authenticated', async () => {
    const a = await login(h.app, 'admin@test.dev', 'Password123!');
    const res = await a.get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('admin');
  });

  it('refreshes and rotates the session', async () => {
    const a = await login(h.app, 'admin@test.dev', 'Password123!');
    const res = await a.post('/api/auth/refresh');
    expect(res.status).toBe(200);
    const me = await a.get('/api/auth/me');
    expect(me.status).toBe(200);
  });

  it('requires a refresh cookie to refresh', async () => {
    const res = await agent(h.app).post('/api/auth/refresh');
    expect(res.status).toBe(401);
  });

  it('logs out and revokes the refresh session', async () => {
    const a = await login(h.app, 'admin@test.dev', 'Password123!');
    const out = await a.post('/api/auth/logout');
    expect(out.status).toBe(204);
    const refresh = await a.post('/api/auth/refresh');
    expect(refresh.status).toBe(401);
  });

  it('blocks suspended accounts from logging in', async () => {
    const teacher = await createUser(h.ctx, {
      email: 'teacher@test.dev',
      name: 'Teacher',
      password: 'Password123!',
      role: 'teacher',
    });
    await setUserStatus(h.ctx, teacher.id, 'suspended');
    const res = await agent(h.app)
      .post('/api/auth/login')
      .send({ email: 'teacher@test.dev', password: 'Password123!' });
    expect(res.status).toBe(403);
  });

  it('returns 400 for github oauth when unconfigured', async () => {
    const res = await agent(h.app).get('/api/auth/oauth/github');
    expect(res.status).toBe(400);
  });

  it('returns 404 for unknown routes', async () => {
    const res = await agent(h.app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('accepts an Authorization: Bearer token', async () => {
    const token = signAccessToken({
      sub: admin.id,
      email: admin.email,
      role: 'admin',
    });
    const res = await agent(h.app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(admin.id);
  });

  it('rejects a token for a user that no longer exists', async () => {
    const token = signAccessToken({
      sub: randomUUID(),
      email: 'ghost@test.dev',
      role: 'admin',
    });
    const res = await agent(h.app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
  });

  it('rejects a token for a suspended user', async () => {
    const teacher = await createUser(h.ctx, {
      email: 'sus@test.dev',
      name: 'Sus',
      password: 'Password123!',
      role: 'teacher',
    });
    await setUserStatus(h.ctx, teacher.id, 'suspended');
    const token = signAccessToken({
      sub: teacher.id,
      email: teacher.email,
      role: 'teacher',
    });
    const res = await agent(h.app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('fails to refresh after the user is deleted', async () => {
    const teacher = await createUser(h.ctx, {
      email: 'temp@test.dev',
      name: 'Temp',
      password: 'Password123!',
      role: 'teacher',
    });
    const a = await login(h.app, 'temp@test.dev', 'Password123!');
    await deleteUser(h.ctx, teacher.id);
    const res = await a.post('/api/auth/refresh');
    expect(res.status).toBe(401);
  });

  it('revokes active sessions when a user is suspended', async () => {
    const teacher = await createUser(h.ctx, {
      email: 'active@test.dev',
      name: 'Active',
      password: 'Password123!',
      role: 'teacher',
    });
    const a = await login(h.app, 'active@test.dev', 'Password123!');
    await setUserStatus(h.ctx, teacher.id, 'suspended');
    const res = await a.post('/api/auth/refresh');
    expect(res.status).toBe(401);
  });

  it('logout tolerates an invalid refresh cookie', async () => {
    const res = await agent(h.app)
      .post('/api/auth/logout')
      .set('Cookie', 'refresh_token=garbage-token');
    expect(res.status).toBe(204);
  });

  it('logout with no cookie is a no-op', async () => {
    const res = await agent(h.app).post('/api/auth/logout');
    expect(res.status).toBe(204);
  });

  it('returns 400 for the github callback when unconfigured', async () => {
    const res = await agent(h.app).get(
      '/api/auth/oauth/github/callback?code=x&state=y'
    );
    expect(res.status).toBe(400);
  });

  it('tolerates a json content-type with an empty body', async () => {
    const a = await login(h.app, 'admin@test.dev', 'Password123!');
    const res = await a
      .post('/api/auth/logout')
      .set('content-type', 'application/json');
    expect(res.status).toBe(204);
  });

  it('returns 422 (not 400) for an empty json body on a body route', async () => {
    const res = await agent(h.app)
      .post('/api/auth/login')
      .set('content-type', 'application/json');
    expect(res.status).toBe(422);
  });

  it('returns 400 for a malformed json body', async () => {
    const res = await agent(h.app)
      .post('/api/auth/login')
      .set('content-type', 'application/json')
      .send('{ not valid json');
    expect(res.status).toBe(400);
  });
});
