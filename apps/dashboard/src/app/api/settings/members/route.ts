import { addMember, listMembers } from '@chatbot-pro/core/settings';
import { NextResponse } from 'next/server';

import type { Role } from '@chatbot-pro/shared/rbac';

import { guard, handleApiError } from '@/server/api';
import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ROLES = new Set<Role>(['OWNER', 'ADMIN', 'MEMBER']);

/** List workspace members. */
export async function GET(request: Request): Promise<Response> {
  try {
    return NextResponse.json({ members: await listMembers() });
  } catch (error) {
    reportRouteError('settings/members', error, request);
    return NextResponse.json({ error: 'Failed to load members.' }, { status: 500 });
  }
}

/** Add a member. Body: `{ email, name?, role, password }`. Requires `members:manage`. */
export async function POST(request: Request): Promise<Response> {
  const denied = await guard('members:manage', { route: 'settings/members' });
  if (denied) return denied;

  let body: { email?: unknown; name?: unknown; role?: unknown; password?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid body.' }, { status: 400 });
  }

  const role = ROLES.has(body.role as Role) ? (body.role as Role) : 'MEMBER';
  try {
    const result = await addMember({
      email: typeof body.email === 'string' ? body.email : '',
      ...(typeof body.name === 'string' ? { name: body.name } : {}),
      role,
      password: typeof body.password === 'string' ? body.password : '',
    });
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ member: result }, { status: 201 });
  } catch (error) {
    return handleApiError(error, { route: 'settings/members' });
  }
}
