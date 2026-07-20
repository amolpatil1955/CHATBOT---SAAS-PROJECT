import { resolveDashboardWidget } from '@chatbot-pro/core/widget';

import { PreviewStage } from './preview-stage';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Widget preview' };
export const dynamic = 'force-dynamic';

/**
 * Full-page preview of the real widget, exactly as a customer sees it — no
 * settings, no editor. It boots the same embed bundle merchants paste onto their
 * storefront against the *saved* config, so this is the honest last look before
 * publishing.
 *
 * Lives at `/widget-preview` rather than `/widget/preview` on purpose: the auth
 * middleware's matcher excludes `/widget/**` so the public embed bundle can be
 * served without a session, and a page under that prefix would inherit the
 * exemption and leak store config to anonymous visitors.
 */
export default async function WidgetPreviewPage() {
  const config = await resolveDashboardWidget();
  return <PreviewStage publicKey={config.publicKey} enabled={config.enabled} />;
}
