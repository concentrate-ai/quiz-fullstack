import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  agent,
  createHarness,
  destroyHarness,
  reset,
  type TestHarness,
} from '../helpers/app';
import { resetEnvCache } from '../../src/config/env';
import { findUserByEmail } from '../../src/services/users.repo';
import { createUser } from '../../src/services/admin.service';

let h: TestHarness;

beforeAll(async () => {
  h = await createHarness();
});
afterAll(async () => {
  await destroyHarness(h);
});
beforeEach(async () => {
  await reset(h.ctx);
  process.env.GITHUB_CLIENT_ID = 'client-id';
  process.env.GITHUB_CLIENT_SECRET = 'client-secret';
  process.env.WEB_APP_URL = 'http://localhost:3000';
  resetEnvCache();
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.GITHUB_CLIENT_ID;
  delete process.env.GITHUB_CLIENT_SECRET;
  resetEnvCache();
});

describe('github oauth flow', () => {
  it('redirects to github and stores a state', async () => {
    const res = await agent(h.app).get('/api/auth/oauth/github');
    expect(res.status).toBe(302);
    expect(res.headers.location).toContain('github.com/login/oauth/authorize');
    const keys = await h.ctx.redis.keys('oauth:state:*');
    expect(keys.length).toBe(1);
  });

  it('completes the callback and provisions a student', async () => {
    const a = agent(h.app);
    await a.get('/api/auth/oauth/github');
    const keys = await h.ctx.redis.keys('oauth:state:*');
    const state = keys[0]!.split(':')[2];

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ access_token: 'tok' }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            id: 555,
            login: 'ghuser',
            name: 'GH User',
            email: 'ghuser@x.com',
          }),
        })
    );

    const res = await a.get(
      `/api/auth/oauth/github/callback?code=abc&state=${state}`
    );
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('http://localhost:3000');

    const created = await findUserByEmail(h.ctx, 'ghuser@x.com');
    expect(created?.role).toBe('student');
    expect(created?.oauth_provider).toBe('github');

    const me = await a.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('ghuser@x.com');
  });

  it('rejects an invalid state', async () => {
    const res = await agent(h.app).get(
      '/api/auth/oauth/github/callback?code=abc&state=nope'
    );
    expect(res.status).toBe(400);
  });

  it('links github to an existing account by email', async () => {
    await createUser(h.ctx, {
      email: 'link@x.com',
      name: 'Existing',
      password: 'Password123!',
      role: 'teacher',
    });

    const a = agent(h.app);
    await a.get('/api/auth/oauth/github');
    const keys = await h.ctx.redis.keys('oauth:state:*');
    const state = keys[0]!.split(':')[2];

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ access_token: 'tok' }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            id: 999,
            login: 'l',
            name: 'Existing',
            email: 'link@x.com',
          }),
        })
    );

    const res = await a.get(
      `/api/auth/oauth/github/callback?code=abc&state=${state}`
    );
    expect(res.status).toBe(302);

    const user = await findUserByEmail(h.ctx, 'link@x.com');
    expect(user?.oauth_provider).toBe('github');
    // Existing role is preserved rather than reset to 'student'.
    expect(user?.role).toBe('teacher');
  });
});
