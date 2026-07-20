import { useLoaderData } from '@remix-run/react';
import { TitleBar } from '@shopify/app-bridge-react';
import { BlockStack, Card, InlineStack, Page, Text } from '@shopify/polaris';

import { requireDashboardContext } from '../lib/dashboard.server';

import type { LoaderFunctionArgs } from '@remix-run/node';

export async function loader({ request }: LoaderFunctionArgs) {
  const { merchant } = await requireDashboardContext(request);

  return {
    store: {
      name: merchant.store.name,
      shopifyDomain: merchant.store.shopifyDomain,
      planName: merchant.store.planName,
      currency: merchant.store.currency,
      country: merchant.store.country,
      email: merchant.store.email,
    },
    organization: merchant.organization,
    owner: merchant.user,
  };
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <InlineStack align="space-between" blockAlign="center" gap="400">
      <Text as="span" tone="subdued" variant="bodyMd">
        {label}
      </Text>
      <Text as="span" variant="bodyMd" fontWeight="medium">
        {value}
      </Text>
    </InlineStack>
  );
}

export default function SettingsPage() {
  const { store, organization, owner } = useLoaderData<typeof loader>();
  const dash = '—';

  return (
    <Page title="Settings" subtitle="Your connected store and organization details.">
      <TitleBar title="Settings" />
      <BlockStack gap="400">
        <Card>
          <BlockStack gap="300">
            <Text as="h3" variant="headingMd">
              Connected store
            </Text>
            <BlockStack gap="200">
              <DetailRow label="Store name" value={store.name ?? dash} />
              <DetailRow label="Shopify domain" value={store.shopifyDomain} />
              <DetailRow label="Shopify plan" value={store.planName ?? dash} />
              <DetailRow label="Currency" value={store.currency ?? dash} />
              <DetailRow label="Country" value={store.country ?? dash} />
              <DetailRow label="Contact email" value={store.email ?? dash} />
            </BlockStack>
          </BlockStack>
        </Card>

        <Card>
          <BlockStack gap="300">
            <Text as="h3" variant="headingMd">
              Organization
            </Text>
            <BlockStack gap="200">
              <DetailRow label="Name" value={organization.name} />
              <DetailRow label="Workspace ID" value={organization.slug} />
              <DetailRow label="Subscription plan" value={organization.plan} />
              <DetailRow label="Owner" value={owner?.name ?? owner?.email ?? dash} />
            </BlockStack>
          </BlockStack>
        </Card>
      </BlockStack>
    </Page>
  );
}
