/**
 * Next.js instrumentation — runs once when the server process boots (before any
 * request is served). This is where the app's fail-fast guarantees live:
 *
 *   1. Validate the environment against the schema, crashing with a readable
 *      message instead of failing deep inside a request handler.
 *   2. Install global handlers so an unhandled rejection/exception is captured.
 *   3. Emit boot diagnostics for security-relevant optional config.
 *
 * Guarded to the Node.js runtime — the edge runtime has no `process.env`
 * secrets and no process-level error hooks.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;

  // Importing the env module runs `validateEnv(envSchema)` as a side effect and
  // throws EnvValidationError if any required secret is missing/malformed.
  const { env } = await import('./env');
  const { installGlobalErrorHandlers } = await import('@chatbot-pro/shared/observability');
  const { createLogger } = await import('@chatbot-pro/shared/logger');
  const { APP_VERSION } = await import('@chatbot-pro/shared/constants');

  const logger = createLogger({ level: env.LOG_LEVEL, bindings: { service: 'dashboard' } });

  installGlobalErrorHandlers();

  if (env.NODE_ENV === 'production') {
    if (!env.SHOPIFY_WEBHOOK_SECRET) {
      logger.warn(
        'SHOPIFY_WEBHOOK_SECRET is not set — all Shopify/GDPR/billing webhooks will be rejected',
      );
    }
    if (!env.METRICS_TOKEN) {
      logger.warn('METRICS_TOKEN is not set — /api/metrics is publicly scrapeable');
    }
  }

  logger.info('dashboard runtime initialized', {
    nodeEnv: env.NODE_ENV,
    version: APP_VERSION,
    logLevel: env.LOG_LEVEL,
    errorTracking: env.SENTRY_DSN ? 'sink-configured' : 'structured-log',
  });
}
