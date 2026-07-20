import { prisma } from '@chatbot-pro/database';

export interface CustomerDataExport {
  shop: string;
  identifier: string;
  conversations: {
    id: string;
    createdAt: string;
    messages: { role: string; content: string; createdAt: string }[];
  }[];
}

/**
 * GDPR `customers/data_request`: export the data we hold for a visitor. We store
 * no Shopify customer PII beyond a widget visitor id and the messages they sent,
 * so the export is the conversations tied to that visitor.
 */
export async function exportCustomerData(
  shopDomain: string,
  identifier: string,
): Promise<CustomerDataExport> {
  const store = await prisma.store.findUnique({
    where: { shopifyDomain: shopDomain },
    select: { id: true },
  });
  if (!store || !identifier) return { shop: shopDomain, identifier, conversations: [] };

  const conversations = await prisma.conversation.findMany({
    where: { storeId: store.id, visitorId: identifier },
    include: {
      messages: {
        orderBy: { createdAt: 'asc' },
        select: { role: true, content: true, createdAt: true },
      },
    },
  });

  return {
    shop: shopDomain,
    identifier,
    conversations: conversations.map((conversation) => ({
      id: conversation.id,
      createdAt: conversation.createdAt.toISOString(),
      messages: conversation.messages.map((message) => ({
        role: message.role,
        content: message.content,
        createdAt: message.createdAt.toISOString(),
      })),
    })),
  };
}

/** GDPR `customers/redact`: delete conversations tied to a visitor. Returns the count removed. */
export async function redactCustomerData(shopDomain: string, identifier: string): Promise<number> {
  const store = await prisma.store.findUnique({
    where: { shopifyDomain: shopDomain },
    select: { id: true },
  });
  if (!store || !identifier) return 0;
  const result = await prisma.conversation.deleteMany({
    where: { storeId: store.id, visitorId: identifier },
  });
  return result.count;
}

/**
 * GDPR `shop/redact` (and uninstall cleanup): delete all data for a shop. The
 * Store cascade removes documents, chunks, conversations, messages, widget
 * config, sync jobs, and uploaded-file records.
 */
export async function redactShopData(shopDomain: string): Promise<boolean> {
  const store = await prisma.store.findUnique({
    where: { shopifyDomain: shopDomain },
    select: { id: true },
  });
  if (!store) return false;
  await prisma.store.delete({ where: { id: store.id } });
  return true;
}
