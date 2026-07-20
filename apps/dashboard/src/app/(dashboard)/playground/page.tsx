import type { Metadata } from 'next';

import { PageHeader } from '@/components/dashboard/page-header';
import { ChatPlayground } from '@/components/playground/chat-playground';

export const metadata: Metadata = { title: 'AI Playground' };

export default function PlaygroundPage() {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="AI Playground"
        description="Chat with your grounded assistant — switch models, inspect citations, and view full request diagnostics in Developer mode."
      />
      <ChatPlayground />
    </div>
  );
}
