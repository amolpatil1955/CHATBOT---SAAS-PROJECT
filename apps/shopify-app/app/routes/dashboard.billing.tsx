import { getBillingState, parsePlanId, startSubscription } from '@chatbot-pro/core';
import { Form, useActionData, useLoaderData, useNavigation } from '@remix-run/react';
import { TitleBar } from '@shopify/app-bridge-react';
import {
  Badge,
  Banner,
  BlockStack,
  Box,
  Button,
  Card,
  Divider,
  InlineGrid,
  InlineStack,
  List,
  Page,
  Text,
} from '@shopify/polaris';

import { requireDashboardContext } from '../lib/dashboard.server';

import type { ActionFunctionArgs, LoaderFunctionArgs } from '@remix-run/node';

export async function loader({ request }: LoaderFunctionArgs) {
  const { merchant } = await requireDashboardContext(request);
  const billing = await getBillingState(merchant.organization.id);
  return { billing };
}

export async function action({ request }: ActionFunctionArgs) {
  const { merchant } = await requireDashboardContext(request);
  const form = await request.formData();
  const planId = parsePlanId(form.get('plan'));
  if (!planId) {
    return { error: 'Unknown plan.' as const };
  }

  const appUrl = process.env.SHOPIFY_APP_URL ?? 'https://localhost:3001';
  const returnUrl = `${appUrl}/dashboard/billing?upgraded=1`;
  const result = await startSubscription(planId, returnUrl, merchant.organization.id);

  // Paid plans need merchant approval on Shopify's charge screen; surface the
  // link (opened in the top frame). Free/fixture plans activate immediately.
  return {
    confirmationUrl: result.confirmationUrl,
    activated: result.activated,
    plan: result.plan,
  };
}

export default function BillingPage() {
  const { billing } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const submitting = navigation.state === 'submitting';

  return (
    <Page title="Billing" subtitle="Manage your ChatBot Pro AI subscription.">
      <TitleBar title="Billing" />
      <BlockStack gap="400">
        {actionData && 'error' in actionData && actionData.error ? (
          <Banner tone="critical">{actionData.error}</Banner>
        ) : null}

        {actionData && 'confirmationUrl' in actionData && actionData.confirmationUrl ? (
          <Banner
            tone="info"
            title="Approve your subscription"
            action={{
              content: 'Approve on Shopify',
              url: actionData.confirmationUrl,
              target: '_top',
            }}
          >
            <p>Confirm the {actionData.plan} charge on Shopify to activate your new plan.</p>
          </Banner>
        ) : null}

        {actionData && 'activated' in actionData && actionData.activated ? (
          <Banner tone="success">Your {actionData.plan} plan is active.</Banner>
        ) : null}

        <Card>
          <BlockStack gap="200">
            <InlineStack align="space-between" blockAlign="center">
              <Text as="h3" variant="headingMd">
                Current plan
              </Text>
              <Badge tone="info">{billing.plan.name}</Badge>
            </InlineStack>
            <Text as="p" tone="subdued" variant="bodyMd">
              Status: {billing.status}
              {billing.trialEndsAt ? ` · trial ends ${billing.trialEndsAt.slice(0, 10)}` : ''}
              {billing.currentPeriodEnd ? ` · renews ${billing.currentPeriodEnd.slice(0, 10)}` : ''}
            </Text>
            <Text
              as="p"
              tone={billing.overLimit.messages ? 'critical' : 'subdued'}
              variant="bodyMd"
            >
              Messages this period: {billing.usage.messagesUsed}
              {billing.limits.messagesPerMonth > 0
                ? ` / ${billing.limits.messagesPerMonth}`
                : ' (unlimited)'}
            </Text>
          </BlockStack>
        </Card>

        <InlineGrid columns={{ xs: 1, sm: 2, md: 3 }} gap="400">
          {billing.plans.map((plan) => {
            const isCurrent = plan.id === billing.plan.id;
            return (
              <Card key={plan.id}>
                <BlockStack gap="300">
                  <InlineStack align="space-between" blockAlign="center">
                    <Text as="h3" variant="headingMd">
                      {plan.name}
                    </Text>
                    {plan.popular ? <Badge tone="success">Popular</Badge> : null}
                  </InlineStack>
                  <Text as="p" variant="headingLg">
                    {plan.contactSales
                      ? 'Contact sales'
                      : plan.priceUsd === 0
                        ? 'Free'
                        : `$${plan.priceUsd}/mo`}
                  </Text>
                  <Divider />
                  <Box minHeight="120px">
                    <List>
                      {plan.features.slice(0, 5).map((feature) => (
                        <List.Item key={feature}>{feature}</List.Item>
                      ))}
                    </List>
                  </Box>
                  {isCurrent ? (
                    <Button disabled>Current plan</Button>
                  ) : plan.contactSales ? (
                    <Button url="mailto:sales@chatbotpro.ai" external>
                      Contact sales
                    </Button>
                  ) : (
                    <Form method="post">
                      <input type="hidden" name="plan" value={plan.id} />
                      <Button submit variant="primary" loading={submitting} fullWidth>
                        {plan.priceUsd === 0 ? 'Switch to Free' : `Choose ${plan.name}`}
                      </Button>
                    </Form>
                  )}
                </BlockStack>
              </Card>
            );
          })}
        </InlineGrid>
      </BlockStack>
    </Page>
  );
}
