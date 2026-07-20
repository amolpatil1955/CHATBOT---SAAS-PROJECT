import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

/**
 * Vitest config for the dashboard app. Node environment (the tests here cover
 * pure server logic — CSRF/CSP decisions, rate limiting, error mapping — not
 * React rendering), with the `@` path alias mirrored from tsconfig.
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
});
