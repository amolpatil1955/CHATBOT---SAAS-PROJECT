import { prisma } from '@chatbot-pro/database';

/**
 * The standalone dashboard has no Shopify OAuth yet, so ingested documents are
 * attached to a single, deterministic "dashboard" store. Upserted so concurrent
 * callers converge on the same row.
 *
 * This helper is shared by nearly every core use-case — it deliberately lives
 * outside any single feature module.
 */
const DASHBOARD_STORE_DOMAIN = 'dashboard.chatbotpro.local';

export async function resolveDashboardStore(): Promise<string> {
  const store = await prisma.store.upsert({
    where: { shopifyDomain: DASHBOARD_STORE_DOMAIN },
    update: {},
    create: {
      shopifyDomain: DASHBOARD_STORE_DOMAIN,
      name: 'ChatBot Pro Dashboard',
      organization: {
        create: { name: 'ChatBot Pro', slug: 'chatbot-pro-dashboard' },
      },
    },
    select: { id: true },
  });
  return store.id;
}
