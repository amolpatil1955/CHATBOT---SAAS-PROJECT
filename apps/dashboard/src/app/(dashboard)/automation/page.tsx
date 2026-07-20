import { AutomationClient } from './automation-client';

import type { Metadata } from 'next';

import { PageHeader } from '@/components/dashboard/page-header';

export const metadata: Metadata = { title: 'Automation' };
export const dynamic = 'force-dynamic';

export default function AutomationPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Automation"
        description="Route, tag, and escalate conversations with no-code rules that run on live chats."
      />
      <AutomationClient />
    </div>
  );
}
