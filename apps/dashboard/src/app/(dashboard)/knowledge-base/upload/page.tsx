import { Button } from '@chatbot-pro/ui';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

import type { Metadata } from 'next';

import { PageHeader } from '@/components/dashboard/page-header';
import { PdfUpload } from '@/components/knowledge-base/pdf-upload';

export const metadata: Metadata = { title: 'Upload PDFs' };

export default function UploadPage() {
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
          title="Upload PDFs"
          description="Add PDF documents to the knowledge base. Text is extracted, chunked, embedded, and made searchable automatically — duplicates are detected and re-uploads are versioned."
        />
      </div>

      <PdfUpload />
    </div>
  );
}
