import { Button } from '@chatbot-pro/ui';
import { Plus } from 'lucide-react';
import Link from 'next/link';

import type { Metadata } from 'next';

import { AgentList } from '@/components/ai-agents/agent-list';
import { PageHeader } from '@/components/dashboard/page-header';

export const metadata: Metadata = { title: 'AI Agents' };
export const dynamic = 'force-dynamic';

export default function AiAgentsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="AI Agents"
        description="Create and manage the assistants that talk to your customers."
      >
        <Button asChild>
          <Link href="/ai-agents/new">
            <Plus /> New agent
          </Link>
        </Button>
      </PageHeader>

      <AgentList />
    </div>
  );
}
