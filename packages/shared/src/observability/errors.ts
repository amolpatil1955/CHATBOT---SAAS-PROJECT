import { createLogger } from '../logger';

import { incrementMetric } from './metrics';

/** A pluggable error sink (e.g. Sentry). Registered once at boot. */
export type ErrorSink = (error: unknown, context?: Record<string, unknown>) => void;

const globalForErrors = globalThis as unknown as { __cbpErrorSink?: ErrorSink };

/** Register the error-tracking backend (Sentry, etc.). */
export function setErrorSink(sink: ErrorSink): void {
  globalForErrors.__cbpErrorSink = sink;
}

const logger = createLogger({ bindings: { service: 'errors' } });

/**
 * Capture an error: structured-log it, bump the `errors_total` metric, and
 * forward it to the registered sink. Never throws.
 */
export function captureError(error: unknown, context?: Record<string, unknown>): void {
  logger.error('Captured error', { error, ...(context ?? {}) });
  incrementMetric('errors_total');
  try {
    globalForErrors.__cbpErrorSink?.(error, context);
  } catch {
    /* a broken sink must never break the request */
  }
}
