import { createLogger } from '../logger';

import { captureError } from './errors';

/**
 * Runtime bootstrap helpers. Call `installGlobalErrorHandlers()` once at process
 * start (e.g. from a Next.js `instrumentation.ts`) so nothing crashes silently.
 */

const logger = createLogger({ bindings: { service: 'runtime' } });

let handlersInstalled = false;

/**
 * Install process-level guards so an unhandled promise rejection or uncaught
 * exception is captured (structured-logged + `errors_total` + error sink)
 * instead of taking the worker down without a trace. Idempotent, and a no-op in
 * runtimes without `process` (e.g. the edge runtime).
 */
export function installGlobalErrorHandlers(): void {
  if (handlersInstalled) return;
  if (typeof process === 'undefined' || typeof process.on !== 'function') return;
  handlersInstalled = true;

  process.on('unhandledRejection', (reason) => {
    captureError(reason, { kind: 'unhandledRejection' });
  });

  process.on('uncaughtException', (error) => {
    captureError(error, { kind: 'uncaughtException' });
    // An uncaught exception leaves the process in an undefined state. We log it
    // for triage but deliberately do NOT exit here — the platform's supervisor
    // (or Next's own handling) decides recycling policy.
  });

  logger.info('global error handlers installed');
}

/** For tests: reset the install guard. */
export function __resetErrorHandlersForTest(): void {
  handlersInstalled = false;
}
