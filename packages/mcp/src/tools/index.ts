import { conversationRepository } from '@chatbot-pro/conversation';
import { search } from '@chatbot-pro/core/retrieval';
import { DocumentSource, prisma } from '@chatbot-pro/database';

import type { McpToolDef, McpToolResult } from '../types';
import type { SearchResponse } from '@chatbot-pro/core/retrieval';

function str(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  return typeof value === 'string' ? value.trim() : '';
}

function int(args: Record<string, unknown>, key: string, fallback: number, max: number): number {
  const value = Number(args[key]);
  return Number.isFinite(value) ? Math.max(1, Math.min(max, Math.trunc(value))) : fallback;
}

function textResult(text: string): McpToolResult {
  return { content: [{ type: 'text', text }] };
}

function errorResult(message: string): McpToolResult {
  return { content: [{ type: 'text', text: message }], isError: true };
}

function formatSearch(response: SearchResponse): string {
  if (response.results.length === 0) return 'No matching content found in the knowledge base.';
  const lines = [
    `Found ${response.results.length} result(s) (top score ${response.results[0]?.score.toFixed(3)}):`,
    '',
  ];
  for (const result of response.results) {
    lines.push(
      `[${result.rank}] ${result.title ?? 'Untitled'}${result.url ? ` (${result.url})` : ''} — score ${result.score.toFixed(3)}`,
    );
    lines.push(result.content.slice(0, 400).trim());
    lines.push('');
  }
  return lines.join('\n').trim();
}

const knowledgeSearch: McpToolDef = {
  name: 'knowledge_search',
  description:
    'Search the store knowledge base (website pages, PDFs, FAQs) and return the most relevant passages with citations.',
  inputSchema: {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'Natural-language search query' },
      topK: { type: 'integer', description: 'Maximum results (1–20)', default: 5 },
    },
    required: ['query'],
  },
  async handler(args, ctx) {
    const query = str(args, 'query');
    if (!query) return errorResult('A "query" is required.');
    const response = await search(query, { storeId: ctx.storeId, topK: int(args, 'topK', 5, 20) });
    return textResult(formatSearch(response));
  },
};

const productSearch: McpToolDef = {
  name: 'product_search',
  description: 'Search synced Shopify products in the knowledge base and return the best matches.',
  inputSchema: {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'Product query (name, feature, use-case)' },
      topK: { type: 'integer', description: 'Maximum results (1–20)', default: 5 },
    },
    required: ['query'],
  },
  async handler(args, ctx) {
    const query = str(args, 'query');
    if (!query) return errorResult('A "query" is required.');
    const response = await search(query, {
      storeId: ctx.storeId,
      topK: int(args, 'topK', 5, 20),
      sources: [DocumentSource.SHOPIFY_PRODUCT],
    });
    return textResult(formatSearch(response));
  },
};

const conversationSearch: McpToolDef = {
  name: 'conversation_search',
  description:
    'Search past customer conversations by content and return matching threads with a snippet.',
  inputSchema: {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'Text to search within conversations' },
      limit: { type: 'integer', description: 'Maximum conversations (1–50)', default: 20 },
    },
    required: ['query'],
  },
  async handler(args, ctx) {
    const query = str(args, 'query');
    if (!query) return errorResult('A "query" is required.');
    const results = await conversationRepository.search(
      ctx.storeId,
      query,
      int(args, 'limit', 20, 50),
    );
    if (results.length === 0) return textResult('No matching conversations found.');
    const text = results
      .map(
        (item) =>
          `- ${item.conversation.title ?? 'Untitled'} (${item.conversation.id}) — "${item.snippet}"`,
      )
      .join('\n');
    return textResult(text);
  },
};

const agentSearch: McpToolDef = {
  name: 'agent_search',
  description: "Describe the store's configured AI assistant and its knowledge coverage.",
  inputSchema: {
    type: 'object',
    properties: {
      query: {
        type: 'string',
        description: 'Optional filter against the assistant title/greeting',
      },
    },
  },
  async handler(args, ctx) {
    const config = await prisma.widgetConfig.findUnique({ where: { storeId: ctx.storeId } });
    if (!config) return textResult('No assistant is configured for this store.');

    const query = str(args, 'query').toLowerCase();
    if (query && !`${config.title} ${config.greeting}`.toLowerCase().includes(query)) {
      return textResult('No assistant matches that query.');
    }

    const coverage = await prisma.document.groupBy({
      by: ['source'],
      where: { storeId: ctx.storeId, status: 'INDEXED' },
      _count: { _all: true },
    });

    const lines = [
      `Assistant: ${config.title}`,
      `Greeting: ${config.greeting}`,
      `Model: ${config.model ?? 'store default'}`,
      `Enabled: ${config.enabled}`,
    ];
    if (config.suggestedQuestions.length > 0) {
      lines.push(`Suggested questions: ${config.suggestedQuestions.join('; ')}`);
    }
    lines.push(
      `Knowledge: ${coverage.map((row) => `${row._count._all} ${row.source}`).join(', ') || 'none indexed'}`,
    );
    return textResult(lines.join('\n'));
  },
};

export const MCP_TOOLS: McpToolDef[] = [
  knowledgeSearch,
  productSearch,
  conversationSearch,
  agentSearch,
];

export function getTool(name: string): McpToolDef | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
