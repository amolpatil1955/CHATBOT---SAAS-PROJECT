/**
 * Request metadata helpers with no heavy dependencies, safe to import from
 * public/customer-facing routes (widget, mcp) without pulling in the RBAC graph.
 */

/**
 * Best-effort client IP from proxy headers, for rate-limit keying. Falls back
 * to a stable sentinel so a missing header never collapses all callers into one
 * shared bucket (`x-forwarded-for` is set by the platform edge/proxy).
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

/**
 * The correlation id assigned by the edge middleware (`x-request-id`), used to
 * tie a request's log lines and any captured error together.
 */
export function getRequestId(request?: Request): string | undefined {
  return request?.headers.get('x-request-id') ?? undefined;
}
