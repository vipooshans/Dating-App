import { defineConfig } from 'vitest/config';

// Run tests through `npm test` (scripts/vitest.mjs), which fixes a Windows drive-letter
// casing issue before Vitest starts.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
    },
  },
});
