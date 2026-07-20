import { TitleBar } from '@shopify/app-bridge-react';
import { Badge, BlockStack, Card, Page, Text } from '@shopify/polaris';

import type { ReactNode } from 'react';

interface PlaceholderPageProps {
  title: string;
  description: string;
  /** Optional extra content rendered below the "coming soon" card. */
  children?: ReactNode;
}

/**
 * Shared scaffold for dashboard sections whose features arrive in later
 * milestones. Keeps every placeholder page consistent.
 */
export function PlaceholderPage({ title, description, children }: PlaceholderPageProps) {
  return (
    <Page title={title} subtitle={description}>
      <TitleBar title={title} />
      <BlockStack gap="400">
        <Card>
          <BlockStack gap="300" inlineAlign="start">
            <Badge tone="attention">Coming soon</Badge>
            <Text as="p" variant="bodyMd" tone="subdued">
              This section is part of the ChatBot Pro AI roadmap and will be enabled in an upcoming
              milestone.
            </Text>
          </BlockStack>
        </Card>
        {children}
      </BlockStack>
    </Page>
  );
}
