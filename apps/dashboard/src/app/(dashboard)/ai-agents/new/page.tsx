import type { Metadata } from 'next';

import { AgentEditor } from '@/components/ai-agents/agent-editor';

export const metadata: Metadata = { title: 'New Agent' };

export default function NewAgentPage() {
  return <AgentEditor mode="create" />;
}
