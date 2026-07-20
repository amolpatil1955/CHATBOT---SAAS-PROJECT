import type { Metadata } from 'next';

import { PageHeader } from '@/components/dashboard/page-header';
import { McpPanel } from '@/components/mcp/mcp-panel';

export const metadata: Metadata = { title: 'MCP Platform' };

export default function McpPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="MCP Platform"
        description="Expose your store's knowledge, products, and conversations to AI agents over the Model Context Protocol."
      />
      <McpPanel />
    </div>
  );
}
