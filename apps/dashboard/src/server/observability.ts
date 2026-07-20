import { createLogger, type Logger } from '@chatbot-pro/shared/logger';
import { captureError } from '@chatbot-pro/shared/observability';

import { getRequestId } from './request';

/**
 * Lean observability helpers for route handlers. Depends only on the shared
 * observability + logger primitives (no RBAC/core graph), so public/customer
 * routes can import it as cheaply as internal ones.
 */

const baseLogger = createLogger({ bindings: { service: 'dashboard' } });

/** A request-scoped child logger bound to the correlation id + route. */
export function routeLogger(route: string, request?: Request): Logger {
  const requestId = getRequestId(request);
  return baseLogger.child({ route, ...(requestId ? { requestId } : {}) });
}

/**
 * Report a route error to the error sink + metrics + structured logs, tagged
 * with the route and (when available) the request correlation id. Replaces bare
 * `console.error` in catch blocks — never throws.
 */
export function reportRouteError(route: string, error: unknown, request?: Request): void {
  const requestId = getRequestId(request);
  captureError(error, { route, ...(requestId ? { requestId } : {}) });
}
