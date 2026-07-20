import { cookies } from 'next/headers';

import { SESSION_COOKIE, verifySessionToken, type SessionPayload } from './session';

/** Read + verify the current session in a route handler / server component. */
export async function getSession(): Promise<SessionPayload | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  return verifySessionToken(token, process.env.AUTH_SECRET ?? '');
}
