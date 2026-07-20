import type { Metadata } from 'next';

import { AnalyticsDashboard } from '@/components/dashboard/analytics-dashboard';
import { PageHeader } from '@/components/dashboard/page-header';

export const metadata: Metadata = { title: 'Analytics' };

export default function AnalyticsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Analytics"
        description="Real-time metrics from your assistant — conversations, tokens, cost, latency, answer quality, top questions, and knowledge coverage."
      />
      <AnalyticsDashboard />
    </div>
  );
}
