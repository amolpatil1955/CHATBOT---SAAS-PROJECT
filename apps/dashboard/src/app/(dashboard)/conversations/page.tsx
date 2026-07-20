import { ConversationsClient } from './conversations-client';

import type { Metadata } from 'next';

import { PageHeader } from '@/components/dashboard/page-header';

export const metadata: Metadata = { title: 'Conversations' };
export const dynamic = 'force-dynamic';

export default function ConversationsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Conversations"
        description="Every chat your AI has handled — search, filter, read the full transcript, tag, and add internal notes."
      />
      <ConversationsClient />
    </div>
  );
}
