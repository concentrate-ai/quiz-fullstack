import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../context';
import { env } from '../config/env';
import { BadRequestError, UnauthorizedError } from '../errors';
import { parse } from '../utils/validation';
import { loginSchema, oauthCallbackSchema } from '../schemas/auth.schema';
import {
  clearAuthCookies,
  REFRESH_COOKIE,
  setAuthCookies,
} from '../auth/cookies';
import { buildGithubAuthUrl, fetchGithubProfile } from '../auth/oauth';
import {
  loginWithOAuth,
  loginWithPassword,
  logout,
  refreshSession,
} from '../services/auth.service';

const OAUTH_STATE_TTL = 600;
const oauthStateKey = (state: string) => `oauth:state:${state}`;

export async function authRoutes(app: FastifyInstance): Promise<void> {
  const ctx: AppContext = { db: app.db, redis: app.redis };

  app.post('/login', async (request, reply) => {
    const { email, password } = parse(loginSchema, request.body);
    const { user, tokens } = await loginWithPassword(ctx, email, password);
    setAuthCookies(reply, tokens.accessToken, tokens.refreshToken);
    return reply.send({ user });
  });

  app.post('/refresh', async (request, reply) => {
    const token = request.cookies?.[REFRESH_COOKIE];
    if (!token) {
      throw new UnauthorizedError('No refresh token provided');
    }
    const { user, tokens } = await refreshSession(ctx, token);
    setAuthCookies(reply, tokens.accessToken, tokens.refreshToken);
    return reply.send({ user });
  });

  app.post('/logout', async (request, reply) => {
    await logout(ctx, request.cookies?.[REFRESH_COOKIE]);
    clearAuthCookies(reply);
    return reply.code(204).send();
  });

  app.get('/me', { preHandler: [app.authenticate] }, async (request) => ({
    user: request.user,
  }));

  // ── GitHub OAuth ──
  app.get('/oauth/github', async (_request, reply) => {
    if (!env().githubOAuthEnabled) {
      throw new BadRequestError('GitHub OAuth is not configured');
    }
    const state = randomUUID();
    await ctx.redis.set(oauthStateKey(state), '1', 'EX', OAUTH_STATE_TTL);
    return reply.redirect(buildGithubAuthUrl(state));
  });

  app.get('/oauth/github/callback', async (request, reply) => {
    if (!env().githubOAuthEnabled) {
      throw new BadRequestError('GitHub OAuth is not configured');
    }
    const { code, state } = parse(oauthCallbackSchema, request.query);

    const consumed = await ctx.redis.del(oauthStateKey(state));
    if (consumed === 0) {
      throw new BadRequestError('Invalid or expired OAuth state');
    }

    const profile = await fetchGithubProfile(code);
    const { tokens } = await loginWithOAuth(ctx, profile);
    setAuthCookies(reply, tokens.accessToken, tokens.refreshToken);
    return reply.redirect(env().WEB_APP_URL);
  });
}
