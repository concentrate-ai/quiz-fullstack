import { describe, expect, it } from 'vitest';
import { loadEnv } from '../../src/config/env';

describe('env', () => {
  it('applies sensible defaults', () => {
    const env = loadEnv({});
    expect(env.API_PORT).toBe(4000);
    expect(env.isProduction).toBe(false);
    expect(env.githubOAuthEnabled).toBe(false);
    expect(env.chatbotEnabled).toBe(false);
    expect(env.corsOrigins).toEqual(['http://localhost:3000']);
  });

  it('parses booleanish values and derives feature flags', () => {
    const env = loadEnv({
      NODE_ENV: 'production',
      COOKIE_SECURE: 'true',
      GITHUB_CLIENT_ID: 'id',
      GITHUB_CLIENT_SECRET: 'secret',
      ANTHROPIC_API_KEY: 'key',
      CORS_ORIGIN: 'http://a.com, http://b.com',
    });
    expect(env.isProduction).toBe(true);
    expect(env.COOKIE_SECURE).toBe(true);
    expect(env.githubOAuthEnabled).toBe(true);
    expect(env.chatbotEnabled).toBe(true);
    expect(env.corsOrigins).toEqual(['http://a.com', 'http://b.com']);
  });

  it('throws a readable error on invalid config', () => {
    expect(() => loadEnv({ API_PORT: '-5' })).toThrow(
      /Invalid environment configuration/
    );
  });
});
