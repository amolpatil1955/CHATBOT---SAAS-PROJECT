import {
  WIDGET_TEMPLATES,
  applyTemplate,
  sanitizeTheme,
  type WidgetTemplate,
} from '@chatbot-pro/core/widget';

import { guard } from '@/server/api';
import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TEMPLATES = new Set<string>(WIDGET_TEMPLATES.map((template) => template.id));

/**
 * Resolve a template preset against the merchant's current theme.
 *
 * Pure computation — nothing is persisted; the builder folds the result into its
 * draft and the merchant still has to hit Save. Living here keeps the presets
 * defined once, in core, rather than mirrored into the browser bundle.
 */
export async function POST(request: Request): Promise<Response> {
  const denied = await guard('widget:manage', { route: 'widget/template' });
  if (denied) return denied;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const { template, theme } = (body ?? {}) as { template?: unknown; theme?: unknown };
  if (typeof template !== 'string' || !TEMPLATES.has(template)) {
    return Response.json({ error: 'Unknown template.' }, { status: 400 });
  }

  try {
    return Response.json({
      theme: applyTemplate(sanitizeTheme(theme), template as WidgetTemplate),
    });
  } catch (error) {
    reportRouteError('widget/template', error, request);
    return Response.json({ error: 'Failed to apply the template.' }, { status: 500 });
  }
}
