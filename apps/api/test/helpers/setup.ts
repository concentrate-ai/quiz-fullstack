process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgres://postgres:postgres@localhost:5432/concentrate-quiz-test';
process.env.REDIS_URL =
  process.env.TEST_REDIS_URL ?? 'redis://localhost:6379/1';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-abcdefghijklmnop';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-abcdefghijklmnop';
process.env.CORS_ORIGIN = 'http://localhost:3000';
