import type { Metadata } from 'next';

import { AgentEditor } from '@/components/ai-agents/agent-editor';

export const metadata: Metadata = { title: 'Edit agent · AI Agents' };
export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ agentId: string }>;
}

export default async function EditAgentPage({ params }: PageProps) {
  const { agentId } = await params;
  return <AgentEditor mode="edit" agentId={agentId} />;
}
