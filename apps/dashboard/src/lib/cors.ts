/**
 * CORS helpers for the public widget API. The widget is embedded on arbitrary
 * merchant origins and authenticates with a public embed key (no cookies), so a
 * permissive `*` origin is appropriate and credentials are never sent.
 */
export const CORS_HEADERS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-max-age': '86400',
};

/** Merge CORS headers into an existing header set. */
export function withCors(headers: Record<string, string> = {}): Record<string, string> {
  return { ...CORS_HEADERS, ...headers };
}

/** JSON response with CORS headers (plus any extra headers, e.g. `retry-after`). */
export function corsJson(
  body: unknown,
  init: { status?: number; headers?: Record<string, string> } = {},
): Response {
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers: withCors({
      'content-type': 'application/json; charset=utf-8',
      ...(init.headers ?? {}),
    }),
  });
}

/** Preflight response. */
export function preflight(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}
