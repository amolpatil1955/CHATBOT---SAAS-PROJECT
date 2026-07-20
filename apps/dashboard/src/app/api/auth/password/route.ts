import { changePassword } from '@chatbot-pro/core/auth';
import { NextResponse } from 'next/server';

import { handleApiError } from '@/server/api';
import { getSession } from '@/server/session-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Change the current user's password. Body: `{ currentPassword, newPassword }`. */
export async function POST(request: Request): Promise<Response> {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Not authenticated.' }, { status: 401 });

  let body: { currentPassword?: unknown; newPassword?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid body.' }, { status: 400 });
  }

  try {
    const result = await changePassword(
      session.userId,
      typeof body.currentPassword === 'string' ? body.currentPassword : '',
      typeof body.newPassword === 'string' ? body.newPassword : '',
    );
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, { route: 'auth/password' });
  }
}
