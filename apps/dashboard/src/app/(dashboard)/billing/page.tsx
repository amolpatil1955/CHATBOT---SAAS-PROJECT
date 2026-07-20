import type { Metadata } from 'next';

import { BillingPanel } from '@/components/billing/billing-panel';
import { PageHeader } from '@/components/dashboard/page-header';

export const metadata: Metadata = { title: 'Billing' };

export default function BillingPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Billing"
        description="Manage your plan, usage, and payment. Plans and charges are handled through Shopify Billing."
      />
      <BillingPanel />
    </div>
  );
}
