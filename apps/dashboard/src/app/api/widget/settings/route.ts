import {
  resolveDashboardWidget,
  rotateWidgetKey,
  updateDashboardWidget,
  type WidgetConfigPatch,
} from '@chatbot-pro/core/widget';

import { guard, handleApiError } from '@/server/api';
import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const THEME_MODES = new Set(['auto', 'light', 'dark']);
const POSITIONS = new Set(['bottom-right', 'bottom-left']);

function str(value: unknown, max: number): string | undefined {
  return typeof value === 'string' ? value.slice(0, max) : undefined;
}

/** Whitelist + coerce a widget config patch. */
function toPatch(raw: unknown): WidgetConfigPatch {
  const source = (raw ?? {}) as Record<string, unknown>;
  const patch: WidgetConfigPatch = {};

  if (typeof source.enabled === 'boolean') patch.enabled = source.enabled;
  if (typeof source.showBranding === 'boolean') patch.showBranding = source.showBranding;

  const title = str(source.title, 80);
  if (title !== undefined) patch.title = title;
  if (source.subtitle === null) patch.subtitle = null;
  else {
    const subtitle = str(source.subtitle, 120);
    if (subtitle !== undefined) patch.subtitle = subtitle;
  }
  const greeting = str(source.greeting, 400);
  if (greeting !== undefined) patch.greeting = greeting;
  const placeholder = str(source.placeholder, 80);
  if (placeholder !== undefined) patch.placeholder = placeholder;
  const primaryColor = str(source.primaryColor, 32);
  if (primaryColor !== undefined && /^#[0-9a-fA-F]{3,8}$/.test(primaryColor))
    patch.primaryColor = primaryColor;
  // Font stack — allow only safe characters (letters, digits, spaces, quotes,
  // commas, hyphens). Empty string resets to the widget's built-in default.
  const fontFamily = str(source.fontFamily, 200);
  if (fontFamily !== undefined && /^[a-zA-Z0-9 ,"'-]*$/.test(fontFamily))
    patch.fontFamily = fontFamily;
  const launcherLabel = str(source.launcherLabel, 40);
  if (launcherLabel !== undefined) patch.launcherLabel = launcherLabel;
  const locale = str(source.locale, 10);
  if (locale !== undefined) patch.locale = locale;
  const model = str(source.model, 60);
  if (model !== undefined) patch.model = model;

  if (typeof source.themeMode === 'string' && THEME_MODES.has(source.themeMode))
    patch.themeMode = source.themeMode;
  if (typeof source.position === 'string' && POSITIONS.has(source.position))
    patch.position = source.position;

  if (Array.isArray(source.suggestedQuestions)) {
    patch.suggestedQuestions = source.suggestedQuestions
      .filter((entry): entry is string => typeof entry === 'string' && entry.trim() !== '')
      .slice(0, 6)
      .map((entry) => entry.slice(0, 120));
  }

  // Premium theme. Passed through raw — the core use-case sanitizes it AND
  // rejects it outright on free plans, so gating cannot be bypassed here.
  if (source.theme !== undefined && source.theme !== null) patch.theme = source.theme;

  return patch;
}

/** Get the dashboard store's widget configuration. */
export async function GET(): Promise<Response> {
  try {
    const config = await resolveDashboardWidget();
    return Response.json({ config });
  } catch (error) {
    reportRouteError('widget/settings', error);
    return Response.json({ error: 'Failed to load widget settings.' }, { status: 500 });
  }
}

/** Update the dashboard store's widget configuration. Requires `widget:manage`. */
export async function PATCH(request: Request): Promise<Response> {
  const denied = await guard('widget:manage', { route: 'widget/settings', op: 'update' });
  if (denied) return denied;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }
  try {
    const config = await updateDashboardWidget(toPatch(body));
    return Response.json({ config });
  } catch (error) {
    return handleApiError(error, { route: 'widget/settings', op: 'update' });
  }
}

/** Rotate the public embed key. Requires `widget:manage`. */
export async function POST(): Promise<Response> {
  const denied = await guard('widget:manage', { route: 'widget/settings', op: 'rotate' });
  if (denied) return denied;

  try {
    const config = await rotateWidgetKey();
    return Response.json({ config });
  } catch (error) {
    return handleApiError(error, { route: 'widget/settings', op: 'rotate' });
  }
}
