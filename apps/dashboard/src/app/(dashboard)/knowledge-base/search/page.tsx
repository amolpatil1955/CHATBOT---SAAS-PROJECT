import { Button } from '@chatbot-pro/ui';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

import type { Metadata } from 'next';

import { PageHeader } from '@/components/dashboard/page-header';
import { SearchPlayground } from '@/components/knowledge-base/search-playground';

export const metadata: Metadata = { title: 'Search Playground' };

export default function SearchPlaygroundPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground w-fit gap-1.5 px-2"
          asChild
        >
          <Link href="/knowledge-base">
            <ArrowLeft className="size-4" /> Knowledge Base
          </Link>
        </Button>
        <PageHeader
          title="Search Playground"
          description="Test hybrid retrieval over your indexed content — tune weights, inspect scores, and preview the context an agent would receive."
        />
      </div>

      <SearchPlayground />
    </div>
  );
}
