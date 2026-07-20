import { createHash, randomBytes, scryptSync } from 'node:crypto';

import {
  PrismaClient,
  Plan,
  SubscriptionStatus,
  DocumentSource,
  DocumentStatus,
  WebsiteSourceStatus,
  MessageRole,
  ConversationState,
} from '@prisma/client';

/**
 * Database seed — realistic demo data for the single-operator dashboard.
 *
 * Creates the deterministic "dashboard" organization/store that the Next.js
 * dashboard resolves (`dashboard.chatbotpro.local`), then populates a full,
 * coherent dataset: an owner user, an active subscription, a knowledge base
 * (documents + vector-embedded chunks), a widget config, an MCP API key, a
 * website source, and ~30 days of conversations with full generation provenance
 * so analytics render real numbers.
 *
 * Idempotent: upserts singletons and replaces the demo store's child records.
 *
 *   pnpm --filter @chatbot-pro/database db:seed
 */

const prisma = new PrismaClient();

const STORE_DOMAIN = 'dashboard.chatbotpro.local';
const ORG_SLUG = 'chatbot-pro-dashboard';
const EMBED_DIM = 1536;

const sha256 = (input: string): string => createHash('sha256').update(input).digest('hex');

/** scrypt hash matching @chatbot-pro/core/auth format: `scrypt$salt$hash`. */
function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`;
}

const DEMO_EMAIL = 'frank@harrisluxuryrealty.com';
const DEMO_PASSWORD = 'ChatBotPro!2026';

/**
 * Self-contained deterministic embedding (stable, L2-normalized) so chunks are
 * vector-searchable without an external embedding provider.
 */
function deterministicEmbedding(text: string): number[] {
  let seed = parseInt(sha256(text).slice(0, 8), 16) >>> 0;
  const next = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  const vec = Array.from({ length: EMBED_DIM }, () => next() * 2 - 1);
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}

const vectorLiteral = (vec: number[]): string => `[${vec.map((v) => v.toFixed(6)).join(',')}]`;
const daysAgo = (n: number): Date => new Date(Date.now() - n * 24 * 60 * 60 * 1000);
const pick = <T>(arr: T[], i: number): T => arr[i % arr.length]!;

const DOCUMENTS: { title: string; url: string; source: DocumentSource; body: string }[] = [
  {
    title: 'Shipping Policy',
    url: 'https://aurorahome.example/pages/shipping',
    source: DocumentSource.WEBSITE,
    body: `We offer free standard shipping on all orders over $75 within the continental United States. Standard shipping takes 3 to 5 business days. Expedited shipping (1 to 2 business days) is available at checkout for $19.99. We ship internationally to over 40 countries; international delivery typically takes 7 to 14 business days and customs fees may apply. Orders are processed within 1 business day. You will receive a tracking number by email once your order ships.`,
  },
  {
    title: 'Returns & Refunds',
    url: 'https://aurorahome.example/pages/returns',
    source: DocumentSource.WEBSITE,
    body: `We accept returns within 30 days of delivery for a full refund. Items must be unused and in their original packaging. To start a return, contact support with your order number and we will email you a prepaid shipping label. Refunds are issued to the original payment method within 5 to 7 business days after we receive the item. Custom or made-to-order furniture is final sale and cannot be returned. Damaged or defective items are replaced free of charge.`,
  },
  {
    title: 'Product Care Guide',
    url: 'https://aurorahome.example/pages/care',
    source: DocumentSource.WEBSITE,
    body: `To keep your linen upholstery looking its best, vacuum weekly with an upholstery attachment and blot spills immediately with a clean, dry cloth. Avoid direct sunlight to prevent fading. For solid wood pieces, dust with a soft dry cloth and apply a natural wood conditioner every six months. Do not use abrasive cleaners. Leather goods should be wiped with a damp cloth and treated with leather conditioner twice a year.`,
  },
  {
    title: 'Frequently Asked Questions',
    url: 'https://aurorahome.example/pages/faq',
    source: DocumentSource.MANUAL,
    body: `Do you offer assembly? Most items ship flat-packed with tools and instructions included; white-glove assembly is available in select metro areas for $99. Can I change my order? Orders can be modified within 2 hours of placing them by contacting support. Do you price match? Yes, we match identical in-stock items from authorized retailers within 14 days of purchase. What is your warranty? All furniture includes a 5-year limited warranty against manufacturing defects.`,
  },
  {
    title: 'Aurora Linen Sofa',
    url: 'https://aurorahome.example/products/aurora-linen-sofa',
    source: DocumentSource.SHOPIFY_PRODUCT,
    body: `The Aurora Linen Sofa is a mid-century inspired three-seater upholstered in stain-resistant Belgian linen over a kiln-dried hardwood frame. It measures 84 inches wide, 38 inches deep, and 34 inches high. Seat cushions are high-resiliency foam wrapped in down-alternative fill. Available in Fog Grey, Sand, and Deep Teal. Price is $1,499 with free shipping. Assembly requires attaching four solid oak legs. Ships in 3 to 5 business days.`,
  },
];

const CONVERSATION_SEEDS: {
  title: string;
  visitor: string;
  qa: { q: string; a: string }[];
}[] = [
  {
    title: 'Shipping question',
    visitor: 'visitor-anna',
    qa: [
      {
        q: 'How long does shipping take?',
        a: 'Standard shipping takes 3 to 5 business days within the continental US, and shipping is free on orders over $75. Expedited 1 to 2 day shipping is available for $19.99.',
      },
      {
        q: 'Do you ship to Canada?',
        a: 'Yes! We ship internationally to over 40 countries. International delivery typically takes 7 to 14 business days, and customs fees may apply.',
      },
    ],
  },
  {
    title: 'Return request',
    visitor: 'visitor-ben',
    qa: [
      {
        q: 'Can I return a sofa I ordered last week?',
        a: 'You can return unused items in original packaging within 30 days of delivery for a full refund. Contact support with your order number and we will email a prepaid label. Note that custom or made-to-order furniture is final sale.',
      },
    ],
  },
  {
    title: 'Sofa details',
    visitor: 'visitor-carla',
    qa: [
      {
        q: 'What are the dimensions of the Aurora Linen Sofa?',
        a: 'The Aurora Linen Sofa measures 84 inches wide, 38 inches deep, and 34 inches high. It seats three and comes in Fog Grey, Sand, and Deep Teal for $1,499 with free shipping.',
      },
      {
        q: 'Is it hard to assemble?',
        a: 'Assembly is simple — you just attach the four solid oak legs. Tools and instructions are included, and it ships in 3 to 5 business days.',
      },
    ],
  },
  {
    title: 'Care instructions',
    visitor: 'visitor-diego',
    qa: [
      {
        q: 'How do I clean linen upholstery?',
        a: 'Vacuum weekly with an upholstery attachment, blot spills immediately with a clean dry cloth, and keep it out of direct sunlight to prevent fading.',
      },
    ],
  },
  {
    title: 'Warranty and assembly',
    visitor: 'visitor-emma',
    qa: [
      {
        q: 'What warranty do you offer?',
        a: 'All furniture includes a 5-year limited warranty against manufacturing defects. White-glove assembly is also available in select metro areas for $99.',
      },
    ],
  },
];

async function main(): Promise<void> {
  console.warn('[seed] Seeding demo data…');

  const organization = await prisma.organization.upsert({
    where: { slug: ORG_SLUG },
    update: { plan: Plan.PRO },
    create: { name: 'ChatBot Pro', slug: ORG_SLUG, plan: Plan.PRO },
  });

  const store = await prisma.store.upsert({
    where: { shopifyDomain: STORE_DOMAIN },
    update: {
      name: 'Aurora Home (Demo)',
      onboardingWebsiteConnected: true,
      onboardingPdfsUploaded: true,
      onboardingProductsSynced: true,
      lastShopifySyncAt: daysAgo(1),
    },
    create: {
      organizationId: organization.id,
      shopifyDomain: STORE_DOMAIN,
      name: 'Aurora Home (Demo)',
      email: 'support@aurorahome.example',
      currency: 'USD',
      country: 'US',
      onboardingWebsiteConnected: true,
      onboardingPdfsUploaded: true,
      onboardingProductsSynced: true,
      lastShopifySyncAt: daysAgo(1),
    },
  });

  const passwordHash = hashPassword(DEMO_PASSWORD);
  await prisma.user.upsert({
    where: { organizationId_email: { organizationId: organization.id, email: DEMO_EMAIL } },
    update: { role: 'OWNER', lastLoginAt: new Date(), passwordHash },
    create: {
      organizationId: organization.id,
      email: DEMO_EMAIL,
      name: 'Frank Harris',
      role: 'OWNER',
      passwordHash,
      lastLoginAt: new Date(),
    },
  });

  await prisma.subscription.upsert({
    where: { organizationId: organization.id },
    update: {
      plan: Plan.PRO,
      status: SubscriptionStatus.ACTIVE,
      provider: 'fixture',
      currentPeriodEnd: daysAgo(-20),
    },
    create: {
      organizationId: organization.id,
      plan: Plan.PRO,
      status: SubscriptionStatus.ACTIVE,
      provider: 'fixture',
      currentPeriodEnd: daysAgo(-20),
    },
  });

  await prisma.billingEvent.deleteMany({ where: { organizationId: organization.id } });
  await prisma.billingEvent.createMany({
    data: [
      {
        organizationId: organization.id,
        type: 'subscription_created',
        plan: Plan.PRO,
        status: 'ACTIVE',
        createdAt: daysAgo(40),
      },
      {
        organizationId: organization.id,
        type: 'activated',
        plan: Plan.PRO,
        amountUsd: 79,
        status: 'ACTIVE',
        createdAt: daysAgo(40),
      },
      {
        organizationId: organization.id,
        type: 'payment',
        plan: Plan.PRO,
        amountUsd: 79,
        status: 'PAID',
        createdAt: daysAgo(10),
      },
    ],
  });

  const publicKey = `cbp_pub_${sha256(store.id).slice(0, 24)}`;
  await prisma.widgetConfig.upsert({
    where: { storeId: store.id },
    update: {},
    create: {
      storeId: store.id,
      publicKey,
      enabled: true,
      title: 'Aurora Home Assistant',
      subtitle: 'Ask about products, shipping, or returns',
      greeting:
        'Hi! I can help with orders, shipping, returns, and product questions. What can I do for you?',
      suggestedQuestions: [
        'How long does shipping take?',
        'What is your return policy?',
        'Tell me about the Aurora Linen Sofa',
      ],
      primaryColor: '#4f46e5',
    },
  });

  const rawKey = `cbp_sk_${randomBytes(24).toString('hex')}`;
  await prisma.apiKey.deleteMany({
    where: { organizationId: organization.id, name: 'Demo MCP Key' },
  });
  await prisma.apiKey.create({
    data: {
      organizationId: organization.id,
      storeId: store.id,
      name: 'Demo MCP Key',
      prefix: `${rawKey.slice(0, 12)}…`,
      keyHash: sha256(rawKey),
      scopes: ['search:read', 'conversations:read'],
      lastUsedAt: daysAgo(2),
    },
  });

  await prisma.websiteSource.deleteMany({ where: { storeId: store.id } });
  const websiteSource = await prisma.websiteSource.create({
    data: {
      storeId: store.id,
      url: 'https://aurorahome.example',
      status: WebsiteSourceStatus.READY,
      title: 'Aurora Home',
      description: 'Modern, sustainably made furniture and home goods.',
      faviconUrl: 'https://aurorahome.example/favicon.ico',
      phase: 'completed',
      maxPages: 50,
      pagesDiscovered: 4,
      pagesCrawled: 4,
      chunkCount: 3,
      vectorCount: 3,
      tokenCount: 900,
      sizeBytes: 12_000,
      startedAt: daysAgo(7),
      finishedAt: daysAgo(7),
      lastIndexedAt: daysAgo(7),
    },
  });

  await prisma.document.deleteMany({ where: { storeId: store.id } });
  for (let i = 0; i < DOCUMENTS.length; i += 1) {
    const d = DOCUMENTS[i]!;
    const doc = await prisma.document.create({
      data: {
        storeId: store.id,
        source: d.source,
        url: d.url,
        title: d.title,
        language: 'en',
        status: DocumentStatus.INDEXED,
        contentText: d.body,
        contentMarkdown: `# ${d.title}\n\n${d.body}`,
        wordCount: d.body.split(/\s+/).length,
        contentHash: sha256(d.body),
        chunkCount: 1,
        vectorCount: 1,
        indexedAt: daysAgo(7),
        ...(d.source === DocumentSource.WEBSITE ? { websiteSourceId: websiteSource.id } : {}),
        ...(d.source === DocumentSource.SHOPIFY_PRODUCT
          ? { externalId: `gid://shopify/Product/${1000 + i}` }
          : {}),
      },
    });

    const chunk = await prisma.documentChunk.create({
      data: {
        documentId: doc.id,
        storeId: store.id,
        chunkIndex: 0,
        content: d.body,
        markdown: d.body,
        wordCount: d.body.split(/\s+/).length,
        charCount: d.body.length,
        tokenEstimate: Math.ceil(d.body.length / 4),
        contentHash: sha256(d.body),
        metadata: { title: d.title, url: d.url },
      },
    });

    const embedding = vectorLiteral(deterministicEmbedding(d.body));
    await prisma.$executeRawUnsafe(
      `UPDATE document_chunks SET embedding = $1::vector, "embeddedAt" = now() WHERE id = $2`,
      embedding,
      chunk.id,
    );
  }

  const faqDoc = await prisma.document.findFirst({
    where: { storeId: store.id, title: 'Frequently Asked Questions' },
  });
  await prisma.uploadedFile.deleteMany({ where: { storeId: store.id } });
  if (faqDoc) {
    await prisma.uploadedFile.create({
      data: {
        storeId: store.id,
        filename: 'aurora-home-faq.pdf',
        contentType: 'application/pdf',
        sizeBytes: 184_320,
        fileHash: sha256('aurora-home-faq.pdf'),
        pageCount: 3,
        storageKey: `uploads/${store.id}/aurora-home-faq.pdf`,
        documentId: faqDoc.id,
      },
    });
  }

  await prisma.conversation.deleteMany({ where: { storeId: store.id } });
  const MODELS = ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'];
  let convIndex = 0;
  for (let day = 28; day >= 0; day -= 1) {
    const perDay = day % 3 === 0 ? 2 : day % 2 === 0 ? 1 : 0;
    for (let k = 0; k < perDay; k += 1) {
      const seed = pick(CONVERSATION_SEEDS, convIndex);
      const when = daysAgo(day);
      const model = pick(MODELS, convIndex);
      convIndex += 1;

      let totalTokens = 0;
      let totalCost = 0;
      const messagesData: {
        role: MessageRole;
        content: string;
        createdAt: Date;
        model?: string;
        inputTokens?: number;
        outputTokens?: number;
        totalTokens?: number;
        costUsd?: number;
        latencyMs?: number;
        finishReason?: string;
      }[] = [];

      seed.qa.forEach((turn, ti) => {
        const at = new Date(when.getTime() + ti * 60_000);
        messagesData.push({ role: MessageRole.USER, content: turn.q, createdAt: at });
        const inTok = 40 + turn.q.length;
        const outTok = 30 + turn.a.length;
        const cost = inTok * 0.00000059 + outTok * 0.00000079;
        totalTokens += inTok + outTok;
        totalCost += cost;
        messagesData.push({
          role: MessageRole.ASSISTANT,
          content: turn.a,
          createdAt: new Date(at.getTime() + 2_000),
          model,
          inputTokens: inTok,
          outputTokens: outTok,
          totalTokens: inTok + outTok,
          costUsd: cost,
          latencyMs: 600 + ((convIndex * 137 + ti * 91) % 1400),
          finishReason: 'stop',
        });
      });

      await prisma.conversation.create({
        data: {
          storeId: store.id,
          visitorId: seed.visitor,
          title: seed.title,
          state: day > 20 ? ConversationState.ARCHIVED : ConversationState.ACTIVE,
          model,
          messageCount: messagesData.length,
          totalTokens,
          totalCostUsd: totalCost,
          lastMessageAt: messagesData[messagesData.length - 1]!.createdAt,
          createdAt: when,
          messages: { create: messagesData },
        },
      });
    }
  }

  const convCount = await prisma.conversation.count({ where: { storeId: store.id } });
  const msgCount = await prisma.message.count({ where: { conversation: { storeId: store.id } } });
  console.warn(
    `[seed] Done. Store ${store.shopifyDomain}: ${DOCUMENTS.length} docs, ${convCount} conversations, ${msgCount} messages.`,
  );
  console.warn(`[seed] Widget public key: ${publicKey}`);
  console.warn(`[seed] Demo MCP key (store once): ${rawKey}`);
}

main()
  .catch((error) => {
    console.error('[seed] Failed:', error);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
