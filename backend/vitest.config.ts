import 'dotenv/config';

import { defineConfig } from 'vitest/config';

/**
 * Tests use a separate database so they never touch development data:
 * DATABASE_URL_TEST if set, otherwise DATABASE_URL with the database renamed to `<name>_test`.
 * tests/global-setup.ts creates it (if missing) and applies migrations before the run.
 *
 * Run tests through `npm test` (scripts/vitest.mjs), which fixes a Windows drive-letter
 * casing issue before Vitest starts.
 */
function testDatabaseUrl(): string {
  if (process.env.DATABASE_URL_TEST) return process.env.DATABASE_URL_TEST;
  const base = process.env.DATABASE_URL;
  if (!base) throw new Error('Set DATABASE_URL (or DATABASE_URL_TEST) in backend/.env to run tests');
  const url = new URL(base);
  const name = url.pathname.replace(/^\//, '') || 'lovemap';
  url.pathname = `/${name.endsWith('_test') ? name : `${name}_test`}`;
  return url.toString();
}

const DATABASE_URL = testDatabaseUrl();
process.env.DATABASE_URL = DATABASE_URL;

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    globalSetup: ['tests/global-setup.ts'],
    // Database tests share one database: run files one at a time.
    fileParallelism: false,
    testTimeout: 15_000,
    hookTimeout: 60_000,
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      DATABASE_URL,
      JWT_ACCESS_SECRET: 'test-only-secret-not-used-anywhere-else-0123456789',
      // Tests sign up many users from one IP; the per-account limit is still tested.
      AUTH_RATE_LIMIT_PER_15_MIN: '10000',
    },
  },
});
