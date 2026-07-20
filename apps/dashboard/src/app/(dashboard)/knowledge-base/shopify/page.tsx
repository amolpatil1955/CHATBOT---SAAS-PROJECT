import { Button } from '@chatbot-pro/ui';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

import type { Metadata } from 'next';

import { PageHeader } from '@/components/dashboard/page-header';
import { ShopifySync } from '@/components/knowledge-base/shopify-sync';

export const metadata: Metadata = { title: 'Shopify Sync' };

export default function ShopifySyncPage() {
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
          title="Shopify Sync"
          description="Keep your catalog in the knowledge base. Products, collections, pages, blog posts, and policies sync in and are embedded automatically; webhooks keep them current."
        />
      </div>

      <ShopifySync />
    </div>
  );
}
