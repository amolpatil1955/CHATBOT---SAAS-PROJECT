import { authenticateUser } from '@chatbot-pro/core/auth';
import { cookies } from 'next/headers';

import { getClientIp } from '@/server/request';
import { SESSION_COOKIE, SESSION_MAX_AGE, createSessionToken } from '@/server/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Simple in-process brute-force guard (per IP).
const attempts = globalThis as unknown as { __loginAttempts?: Map<string, number[]> };
function tooManyAttempts(ip: string): boolean {
  if (!attempts.__loginAttempts) attempts.__loginAttempts = new Map();
  const now = Date.now();
  const list = (attempts.__loginAttempts.get(ip) ?? []).filter((t) => t > now - 60_000);
  list.push(now);
  attempts.__loginAttempts.set(ip, list);
  return list.length > 10;
}

/** Credential login. Body: `{ email, password }`. Sets an HttpOnly session cookie. */
export async function POST(request: Request): Promise<Response> {
  if (tooManyAttempts(getClientIp(request))) {
    return Response.json({ error: 'Too many attempts. Try again shortly.' }, { status: 429 });
  }

  let body: { email?: unknown; password?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const email = typeof body.email === 'string' ? body.email : '';
  const password = typeof body.password === 'string' ? body.password : '';

  const user = await authenticateUser(email, password);
  if (!user) {
    return Response.json({ error: 'Invalid email or password.' }, { status: 401 });
  }

  const token = await createSessionToken(
    {
      userId: user.userId,
      organizationId: user.organizationId,
      role: user.role,
      email: user.email,
    },
    process.env.AUTH_SECRET ?? '',
  );

  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });

  return Response.json({ ok: true, user: { email: user.email, name: user.name, role: user.role } });
}
