import { resolveDashboardActor } from '@chatbot-pro/core/system';
import { RateLimitError, isAppError, toErrorResponse } from '@chatbot-pro/shared/errors';
import { captureError } from '@chatbot-pro/shared/observability';
import { assertCan, type Permission, type Role } from '@chatbot-pro/shared/rbac';
import { NextResponse } from 'next/server';

import { getSession } from './session-server';

export { getClientIp } from './request';

const ROLES = new Set<Role>(['OWNER', 'ADMIN', 'MEMBER']);

/**
 * Server-side helpers shared by dashboard API route handlers: RBAC enforcement,
 * uniform error mapping, and request metadata extraction. Keeping these in one
 * place means every route gates and fails the same way.
 */

/**
 * Resolve the acting principal and assert it holds `permission`. Throws
 * `ForbiddenError` (→ 403 via {@link handleApiError}) when it does not.
 */
export async function requirePermission(permission: Permission): Promise<void> {
  // Prefer the authenticated session's role; fall back to the resolved operator
  // (single-tenant) when there is no session (e.g. server-internal calls).
  const session = await getSession();
  const role: Role =
    session && ROLES.has(session.role as Role)
      ? (session.role as Role)
      : (await resolveDashboardActor()).role;
  assertCan(role, permission);
}

/**
 * Guard clause for route handlers. Returns a 403 response when the actor lacks
 * `permission`, or `null` to proceed. Prepend to a handler:
 *
 *   const denied = await guard('billing:manage', { route: 'billing/subscribe' });
 *   if (denied) return denied;
 */
export async function guard(
  permission: Permission,
  context?: Record<string, unknown>,
): Promise<NextResponse | null> {
  try {
    await requirePermission(permission);
    return null;
  } catch (error) {
    return handleApiError(error, context);
  }
}

/**
 * Map any thrown value to a JSON error response. Known `AppError`s surface their
 * code/message and status; everything else is masked as a generic 500 and
 * forwarded to error tracking so internal details never leak to clients.
 */
export function handleApiError(error: unknown, context?: Record<string, unknown>): NextResponse {
  const { status, code, message } = toErrorResponse(error);

  // Report unexpected failures (and anything 5xx) to the error sink + metrics.
  if (!isAppError(error) || status >= 500) {
    captureError(error, context);
  }

  const headers: Record<string, string> = {};
  if (error instanceof RateLimitError && error.retryAfterSeconds !== undefined) {
    headers['retry-after'] = String(error.retryAfterSeconds);
  }

  return NextResponse.json({ error: message, code }, { status, headers });
}
