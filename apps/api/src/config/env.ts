import { z } from 'zod';

// Central, validated environment configuration.
const booleanish = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((v) => v === true || v === 'true' || v === '1');

const EnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),

  API_HOST: z.string().default('0.0.0.0'),
  API_PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),

  DATABASE_URL: z
    .string()
    .default('postgres://postgres:postgres@localhost:5432/concentrate-quiz'),
  REDIS_URL: z.string().default('redis://localhost:6379'),

  JWT_ACCESS_SECRET: z.string().min(1).default('dev-access-secret-change-me'),
  JWT_REFRESH_SECRET: z.string().min(1).default('dev-refresh-secret-change-me'),
  JWT_ACCESS_TTL: z.coerce.number().int().positive().default(900),
  JWT_REFRESH_TTL: z.coerce
    .number()
    .int()
    .positive()
    .default(60 * 60 * 24 * 14),
  COOKIE_SECURE: booleanish.default(false),

  GITHUB_CLIENT_ID: z.string().default(''),
  GITHUB_CLIENT_SECRET: z.string().default(''),
  OAUTH_REDIRECT_URI: z
    .string()
    .default('http://localhost:4000/api/auth/oauth/github/callback'),
  WEB_APP_URL: z.string().default('http://localhost:3000'),

  ANTHROPIC_API_KEY: z.string().default(''),
  CHATBOT_MODEL: z.string().default('claude-opus-4-8'),
});

export type Env = z.infer<typeof EnvSchema> & {
  corsOrigins: string[];
  isProduction: boolean;
  isTest: boolean;
  githubOAuthEnabled: boolean;
  chatbotEnabled: boolean;
};

let cached: Env | null = null;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  const base = parsed.data;
  return {
    ...base,
    corsOrigins: base.CORS_ORIGIN.split(',')
      .map((o) => o.trim())
      .filter(Boolean),
    isProduction: base.NODE_ENV === 'production',
    isTest: base.NODE_ENV === 'test',
    githubOAuthEnabled: Boolean(
      base.GITHUB_CLIENT_ID && base.GITHUB_CLIENT_SECRET
    ),
    chatbotEnabled: Boolean(base.ANTHROPIC_API_KEY),
  };
}

export function env(): Env {
  if (!cached) {
    cached = loadEnv();
  }
  return cached;
}

export function resetEnvCache(): void {
  cached = null;
}
