/** Header carrying the correlation id across requests + logs. */
export const REQUEST_ID_HEADER = 'x-request-id';

/** Generate a request/correlation id. */
export function newRequestId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `req-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
}
