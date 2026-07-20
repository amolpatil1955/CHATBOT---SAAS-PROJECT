import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

/**
 * Aggregate test + coverage config for the whole monorepo. Deliberately NOT
 * named `vitest.config.*`/`vitest.workspace.*` so per-package `vitest run`
 * (via turbo) never auto-detects it — this is used only by the root
 * `test:coverage` script (`vitest run --config vitest.root.mts --coverage`).
 */
export default defineConfig({
  test: {
    include: ['packages/*/src/**/*.test.ts', 'apps/dashboard/src/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'json-summary', 'html'],
      reportsDirectory: './coverage',
      include: ['packages/*/src/**/*.ts', 'apps/dashboard/src/server/**/*.ts'],
      exclude: [
        '**/*.test.ts',
        '**/*.d.ts',
        '**/index.ts',
        '**/*.config.*',
        '**/generated/**',
      ],
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./apps/dashboard/src', import.meta.url)),
    },
  },
});
