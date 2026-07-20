import { getDashboardStats } from '@chatbot-pro/core';
import { useNavigate } from '@remix-run/react';
import { useLoaderData } from '@remix-run/react';
import { TitleBar } from '@shopify/app-bridge-react';
import {
  Badge,
  BlockStack,
  Button,
  Card,
  InlineGrid,
  InlineStack,
  Page,
  ProgressBar,
  Text,
} from '@shopify/polaris';

import { requireDashboardContext } from '../lib/dashboard.server';

import type { LoaderFunctionArgs } from '@remix-run/node';

export async function loader({ request }: LoaderFunctionArgs) {
  const { merchant } = await requireDashboardContext(request);
  const stats = await getDashboardStats(merchant.store.id);

  return {
    store: {
      name: merchant.store.name,
      shopifyDomain: merchant.store.shopifyDomain,
      planName: merchant.store.planName,
      currency: merchant.store.currency,
      country: merchant.store.country,
    },
    onboarding: merchant.onboarding,
    stats,
  };
}

export default function OverviewPage() {
  const { store, onboarding, stats } = useLoaderData<typeof loader>();
  const navigate = useNavigate();

  const goToKnowledgeBase = () => navigate('/dashboard/knowledge-base');

  const onboardingCards = [
    {
      key: 'website',
      title: 'Connect Website',
      description:
        'Crawl your storefront and help center so the assistant can answer from your own content.',
      done: onboarding.websiteConnected,
      cta: 'Connect website',
    },
    {
      key: 'pdfs',
      title: 'Upload PDFs',
      description: 'Add product manuals, policies, and guides as PDF sources.',
      done: onboarding.pdfsUploaded,
      cta: 'Upload PDFs',
    },
    {
      key: 'products',
      title: 'Sync Shopify Products',
      description: 'Import your catalog so shoppers get accurate product answers.',
      done: onboarding.productsSynced,
      cta: 'Sync products',
    },
  ];

  const stat = [
    { label: 'Documents', value: stats.documents },
    { label: 'Conversations', value: stats.conversations },
    { label: 'Chatbots', value: stats.chatbots },
  ];

  const progress = Math.round((onboarding.completedCount / onboarding.totalCount) * 100);

  return (
    <Page title="Overview">
      <TitleBar title="Overview" />
      <BlockStack gap="500">
        {/* Connected store summary (name + plan) */}
        <Card>
          <InlineStack align="space-between" blockAlign="center" wrap={false} gap="400">
            <BlockStack gap="100">
              <Text as="h2" variant="headingLg">
                {store.name ?? store.shopifyDomain}
              </Text>
              <Text as="span" tone="subdued" variant="bodyMd">
                {store.shopifyDomain}
                {store.country ? ` · ${store.country}` : ''}
                {store.currency ? ` · ${store.currency}` : ''}
              </Text>
            </BlockStack>
            <Badge tone="success">{store.planName ?? 'Plan unavailable'}</Badge>
          </InlineStack>
        </Card>

        {/* Onboarding checklist */}
        <Card>
          <BlockStack gap="400">
            <BlockStack gap="200">
              <Text as="h3" variant="headingMd">
                Get started
              </Text>
              <Text as="p" tone="subdued" variant="bodyMd">
                {onboarding.completedCount} of {onboarding.totalCount} steps complete
              </Text>
              <ProgressBar progress={progress} size="small" tone="primary" />
            </BlockStack>

            <InlineGrid columns={{ xs: 1, md: 3 }} gap="400">
              {onboardingCards.map((card) => (
                <Card key={card.key} background="bg-surface-secondary">
                  <BlockStack gap="300">
                    <InlineStack align="space-between" blockAlign="center">
                      <Text as="h4" variant="headingSm">
                        {card.title}
                      </Text>
                      {card.done ? <Badge tone="success">Done</Badge> : <Badge>To do</Badge>}
                    </InlineStack>
                    <Text as="p" tone="subdued" variant="bodySm">
                      {card.description}
                    </Text>
                    <InlineStack>
                      <Button onClick={goToKnowledgeBase} variant="primary" disabled={card.done}>
                        {card.cta}
                      </Button>
                    </InlineStack>
                  </BlockStack>
                </Card>
              ))}
            </InlineGrid>
          </BlockStack>
        </Card>

        {/* Headline stats */}
        <InlineGrid columns={{ xs: 1, sm: 3 }} gap="400">
          {stat.map((item) => (
            <Card key={item.label}>
              <BlockStack gap="100">
                <Text as="span" tone="subdued" variant="bodySm">
                  {item.label}
                </Text>
                <Text as="span" variant="heading2xl">
                  {item.value}
                </Text>
              </BlockStack>
            </Card>
          ))}
        </InlineGrid>
      </BlockStack>
    </Page>
  );
}
