import type { Metadata } from 'next';

import { PageHeader } from '@/components/dashboard/page-header';
import { WidgetSettings } from '@/components/widget/widget-settings';

export const metadata: Metadata = { title: 'Widget' };

export default function WidgetPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Customer Widget"
        description="Configure and install the AI chat widget on your storefront — one <script> tag, grounded answers, streaming, and citations."
      />
      <WidgetSettings />
    </div>
  );
}
