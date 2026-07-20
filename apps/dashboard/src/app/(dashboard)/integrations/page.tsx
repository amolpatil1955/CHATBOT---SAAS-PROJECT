import { IntegrationsClient } from './integrations-client';

import type { Metadata } from 'next';

import { PageHeader } from '@/components/dashboard/page-header';

export const metadata: Metadata = { title: 'Integrations' };
export const dynamic = 'force-dynamic';

export default function IntegrationsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Integrations"
        description="Connect ChatBot Pro to the tools your store already runs on."
      />
      <IntegrationsClient />
    </div>
  );
}
