/**
 * Environment validation entrypoint.
 *
 * Consumers import the schema + validator and build their own typed `env`
 * object scoped to what they actually need, e.g.:
 *
 *   // apps/dashboard/src/env.ts
 *   import { validateEnv, envSchema } from '@chatbot-pro/shared/env';
 *   export const env = validateEnv(envSchema);
 */
export * from './schema';
export * from './validate';
