import { removeMember, updateMemberRole } from '@chatbot-pro/core/settings';
import { NextResponse } from 'next/server';

import type { Role } from '@chatbot-pro/shared/rbac';

import { guard, handleApiError } from '@/server/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };
const ROLES = new Set<Role>(['OWNER', 'ADMIN', 'MEMBER']);

/** Change a member's role. Requires `members:manage`. */
export async function PATCH(request: Request, { params }: Ctx): Promise<Response> {
  const denied = await guard('members:manage', { route: 'settings/members/:id' });
  if (denied) return denied;

  const { id } = await params;
  let body: { role?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid body.' }, { status: 400 });
  }
  if (!ROLES.has(body.role as Role)) {
    return NextResponse.json({ error: 'Invalid role.' }, { status: 400 });
  }
  try {
    const result = await updateMemberRole(id, body.role as Role);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.notFound ? 404 : 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, { route: 'settings/members/:id' });
  }
}

/** Remove a member. Requires `members:manage`. */
export async function DELETE(_request: Request, { params }: Ctx): Promise<Response> {
  const denied = await guard('members:manage', { route: 'settings/members/:id', op: 'delete' });
  if (denied) return denied;

  const { id } = await params;
  try {
    const result = await removeMember(id);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, { route: 'settings/members/:id', op: 'delete' });
  }
}
