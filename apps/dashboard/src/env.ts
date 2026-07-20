import { envSchema, validateEnv } from '@chatbot-pro/shared/env';

/**
 * Validated, typed environment for the dashboard.
 *
 * Import this instead of touching `process.env` directly so a misconfigured
 * deploy fails at boot with a clear message. Server-only: do not import from
 * Client Components — only `NEXT_PUBLIC_*` values are safe in the browser.
 */
export const env = validateEnv(envSchema);
