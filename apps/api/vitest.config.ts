import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['test/**/*.test.ts', 'src/**/*.test.ts'],
    setupFiles: ['test/helpers/setup.ts'],
    globalSetup: ['test/helpers/global-setup.ts'],
    // Integration tests share a single Postgres/Redis instance, so run files
    // serially to keep the schema deterministic between suites.
    fileParallelism: false,
    hookTimeout: 30_000,
    testTimeout: 20_000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'text-summary', 'html', 'lcov'],
      reportsDirectory: './coverage',
      include: ['src/**/*.ts'],
      exclude: [
        // Entry points and infrastructure bootstrap (exercised end-to-end via
        // docker/migrate/seed, but not meaningful to unit test in isolation).
        'src/index.ts',
        'src/db/index.ts',
        'src/db/migrator.ts',
        'src/db/migrate.ts',
        'src/db/seed.ts',
        'src/db/types.ts',
        'src/db/migrations/**',
        'src/redis/index.ts',
        'src/context.ts',
        'src/types/**',
        'src/**/*.d.ts',
      ],
      // Line/statement/function coverage is held near-total; the branch floor
      // sits just below the achieved figure so unavoidable defensive guards
      // (`?? default`, optional chaining) don't make the gate flaky.
      thresholds: {
        statements: 95,
        branches: 85,
        functions: 95,
        lines: 95,
      },
    },
  },
});
