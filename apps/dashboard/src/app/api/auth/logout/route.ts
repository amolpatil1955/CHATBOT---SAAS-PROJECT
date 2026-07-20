import { cookies } from 'next/headers';

import { SESSION_COOKIE } from '@/server/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Clear the session cookie. */
export async function POST(): Promise<Response> {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return Response.json({ ok: true });
}
