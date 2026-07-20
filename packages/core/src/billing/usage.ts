import { prisma } from '@chatbot-pro/database';

export interface Usage {
  /** Billable AI answers generated in the current period. */
  messagesUsed: number;
  documentsUsed: number;
  seatsUsed: number;
  periodStart: string;
}

/** Usage for an organization within the current billing period. */
export async function getUsage(organizationId: string, periodStart?: Date): Promise<Usage> {
  const start = periodStart ?? new Date(Date.now() - 30 * 86_400_000);

  const stores = await prisma.store.findMany({
    where: { organizationId },
    select: { id: true },
  });
  const storeIds = stores.map((store) => store.id);

  const [messagesUsed, documentsUsed, seatsUsed] = await Promise.all([
    storeIds.length === 0
      ? Promise.resolve(0)
      : prisma.message.count({
          where: {
            conversation: { storeId: { in: storeIds } },
            role: 'ASSISTANT',
            createdAt: { gte: start },
          },
        }),
    storeIds.length === 0
      ? Promise.resolve(0)
      : prisma.document.count({ where: { storeId: { in: storeIds } } }),
    prisma.user.count({ where: { organizationId } }),
  ]);

  return { messagesUsed, documentsUsed, seatsUsed, periodStart: start.toISOString() };
}
