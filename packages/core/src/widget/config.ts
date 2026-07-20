import { randomBytes } from 'node:crypto';

import { Plan, prisma } from '@chatbot-pro/database';

import { resolveDashboardStore } from '../store';

import { isPremiumPlan, sanitizeTheme } from './theme';

import type { WidgetTheme } from './theme';
import type { Prisma, WidgetConfig as WidgetConfigRow } from '@chatbot-pro/database';

/** Full widget configuration (dashboard view). */
export interface WidgetConfigView {
  id: string;
  storeId: string;
  publicKey: string;
  enabled: boolean;
  title: string;
  subtitle: string | null;
  greeting: string;
  placeholder: string;
  suggestedQuestions: string[];
  themeMode: string;
  primaryColor: string;
  fontFamily: string;
  position: string;
  launcherLabel: string | null;
  locale: string;
  showBranding: boolean;
  model: string | null;
  /** Premium customization. Always present (defaults) so the UI can render it. */
  theme: WidgetTheme;
  /** True when the org's plan unlocks premium customization. */
  premium: boolean;
  createdAt: string;
  updatedAt: string;
}

/** The subset safe to serve to the embedded widget (no internal ids). */
export interface PublicWidgetConfig {
  publicKey: string;
  enabled: boolean;
  title: string;
  subtitle: string | null;
  greeting: string;
  placeholder: string;
  suggestedQuestions: string[];
  themeMode: string;
  primaryColor: string;
  fontFamily: string;
  position: string;
  launcherLabel: string | null;
  locale: string;
  showBranding: boolean;
  /** Only served on paid plans — free widgets render the default styling. */
  theme: WidgetTheme | null;
}

export interface WidgetConfigPatch {
  enabled?: boolean;
  title?: string;
  subtitle?: string | null;
  greeting?: string;
  placeholder?: string;
  suggestedQuestions?: string[];
  themeMode?: string;
  primaryColor?: string;
  fontFamily?: string;
  position?: string;
  launcherLabel?: string | null;
  locale?: string;
  showBranding?: boolean;
  model?: string | null;
  /** Premium theme. Ignored (rejected) on free plans — see updateDashboardWidget. */
  theme?: unknown;
}

/** The plan that owns a store (drives premium gating). */
async function planForStore(storeId: string): Promise<Plan> {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { organization: { select: { plan: true } } },
  });
  return store?.organization.plan ?? Plan.FREE;
}

function mapView(row: WidgetConfigRow, premium: boolean): WidgetConfigView {
  return {
    theme: sanitizeTheme(row.theme),
    premium,
    id: row.id,
    storeId: row.storeId,
    publicKey: row.publicKey,
    enabled: row.enabled,
    title: row.title,
    subtitle: row.subtitle,
    greeting: row.greeting,
    placeholder: row.placeholder,
    suggestedQuestions: row.suggestedQuestions,
    themeMode: row.themeMode,
    primaryColor: row.primaryColor,
    fontFamily: row.fontFamily,
    position: row.position,
    launcherLabel: row.launcherLabel,
    locale: row.locale,
    showBranding: row.showBranding,
    model: row.model,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Reduce a full config to the public shape served to the widget. Premium
 * styling is withheld on free plans, so an org that downgrades immediately
 * falls back to the default look.
 */
export function toPublicConfig(view: WidgetConfigView): PublicWidgetConfig {
  return {
    theme: view.premium ? view.theme : null,
    publicKey: view.publicKey,
    enabled: view.enabled,
    title: view.title,
    subtitle: view.subtitle,
    greeting: view.greeting,
    placeholder: view.placeholder,
    suggestedQuestions: view.suggestedQuestions,
    themeMode: view.themeMode,
    primaryColor: view.primaryColor,
    fontFamily: view.fontFamily,
    position: view.position,
    launcherLabel: view.launcherLabel,
    locale: view.locale,
    showBranding: view.showBranding,
  };
}

function newPublicKey(): string {
  return `cbp_pub_${randomBytes(18).toString('base64url')}`;
}

/** Look up a store + its widget config by public embed key. */
export async function getWidgetByPublicKey(
  publicKey: string,
): Promise<{ storeId: string; config: WidgetConfigView } | null> {
  const row = await prisma.widgetConfig.findUnique({ where: { publicKey } });
  if (!row) return null;
  const premium = isPremiumPlan(await planForStore(row.storeId));
  return { storeId: row.storeId, config: mapView(row, premium) };
}

/** Ensure the standalone dashboard store has a widget config, returning it. */
export async function resolveDashboardWidget(): Promise<WidgetConfigView> {
  const storeId = await resolveDashboardStore();
  const premium = isPremiumPlan(await planForStore(storeId));
  const existing = await prisma.widgetConfig.findUnique({ where: { storeId } });
  if (existing) return mapView(existing, premium);

  const created = await prisma.widgetConfig.create({
    data: { storeId, publicKey: newPublicKey() },
  });
  return mapView(created, premium);
}

/**
 * Update the dashboard store's widget config.
 *
 * Premium theming is enforced here, server-side: a free plan cannot persist a
 * theme even if the client sends one.
 */
export async function updateDashboardWidget(patch: WidgetConfigPatch): Promise<WidgetConfigView> {
  await resolveDashboardWidget();
  const storeId = await resolveDashboardStore();
  const premium = isPremiumPlan(await planForStore(storeId));

  const data: Prisma.WidgetConfigUpdateInput = {
    ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
    ...(patch.title !== undefined ? { title: patch.title } : {}),
    ...(patch.subtitle !== undefined ? { subtitle: patch.subtitle } : {}),
    ...(patch.greeting !== undefined ? { greeting: patch.greeting } : {}),
    ...(patch.placeholder !== undefined ? { placeholder: patch.placeholder } : {}),
    ...(patch.suggestedQuestions !== undefined
      ? { suggestedQuestions: patch.suggestedQuestions }
      : {}),
    ...(patch.themeMode !== undefined ? { themeMode: patch.themeMode } : {}),
    ...(patch.primaryColor !== undefined ? { primaryColor: patch.primaryColor } : {}),
    ...(patch.fontFamily !== undefined ? { fontFamily: patch.fontFamily } : {}),
    ...(patch.position !== undefined ? { position: patch.position } : {}),
    ...(patch.launcherLabel !== undefined ? { launcherLabel: patch.launcherLabel } : {}),
    ...(patch.locale !== undefined ? { locale: patch.locale } : {}),
    ...(patch.showBranding !== undefined ? { showBranding: patch.showBranding } : {}),
    ...(patch.model !== undefined ? { model: patch.model } : {}),
    // Paid plans only. Sanitized because this styling is served to third-party
    // sites; free plans silently keep their existing (default) theme.
    ...(patch.theme !== undefined && premium
      ? { theme: sanitizeTheme(patch.theme) as unknown as Prisma.InputJsonValue }
      : {}),
  };

  const updated = await prisma.widgetConfig.update({ where: { storeId }, data });
  return mapView(updated, premium);
}

/** Regenerate the public key (revokes existing embeds). */
export async function rotateWidgetKey(): Promise<WidgetConfigView> {
  await resolveDashboardWidget();
  const storeId = await resolveDashboardStore();
  const premium = isPremiumPlan(await planForStore(storeId));
  const updated = await prisma.widgetConfig.update({
    where: { storeId },
    data: { publicKey: newPublicKey() },
  });
  return mapView(updated, premium);
}
