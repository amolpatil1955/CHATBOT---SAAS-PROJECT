import {
  getWorkspaceSettings,
  updateProfile,
  updateWorkspace,
  updateWorkspacePrefs,
  type WorkspacePrefs,
} from '@chatbot-pro/core/settings';
import { NextResponse } from 'next/server';

import { handleApiError } from '@/server/api';
import { reportRouteError } from '@/server/observability';
import { getSession } from '@/server/session-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** All workspace settings for the current user. */
export async function GET(request: Request): Promise<Response> {
  try {
    const session = await getSession();
    const settings = await getWorkspaceSettings(session?.userId);
    return NextResponse.json(settings);
  } catch (error) {
    reportRouteError('settings', error, request);
    return NextResponse.json({ error: 'Failed to load settings.' }, { status: 500 });
  }
}

/** Update `{ profile?, workspace?, prefs? }`. */
export async function PATCH(request: Request): Promise<Response> {
  let body: {
    profile?: { name?: string };
    workspace?: { name?: string; storeName?: string; storeEmail?: string };
    prefs?: Partial<WorkspacePrefs>;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid body.' }, { status: 400 });
  }

  try {
    const session = await getSession();
    if (body.profile?.name !== undefined && session?.userId) {
      await updateProfile(session.userId, body.profile.name);
    }
    if (body.workspace) await updateWorkspace(body.workspace);
    if (body.prefs) await updateWorkspacePrefs(body.prefs);

    const settings = await getWorkspaceSettings(session?.userId);
    return NextResponse.json(settings);
  } catch (error) {
    return handleApiError(error, { route: 'settings' });
  }
}
