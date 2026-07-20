import { Button } from '@chatbot-pro/ui';
import { Search } from 'lucide-react';
import Link from 'next/link';

import { KnowledgeBaseClient } from './kb-client';

import type { Metadata } from 'next';

import { PageHeader } from '@/components/dashboard/page-header';

export const metadata: Metadata = { title: 'Knowledge Base' };
export const dynamic = 'force-dynamic';

export default function KnowledgeBasePage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Knowledge Base"
        description="Everything your AI has learned — fetch websites, upload PDFs, and inspect the extracted content, chunks, and embeddings."
      >
        <Button variant="outline" asChild>
          <Link href="/knowledge-base/search">
            <Search /> Search playground
          </Link>
        </Button>
      </PageHeader>

      <KnowledgeBaseClient />
    </div>
  );
}
