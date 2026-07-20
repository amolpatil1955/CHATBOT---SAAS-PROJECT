import { getPrompt, MCP_PROMPTS } from '../prompts';
import { listResources, readResource } from '../resources';
import { getTool, MCP_TOOLS } from '../tools';

import type { McpContext } from '../types';

export const MCP_PROTOCOL_VERSION = '2024-11-05';
export const MCP_SERVER_INFO = { name: 'chatbot-pro', version: '0.1.0' };

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: unknown;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string };
}

function ok(id: string | number | null, result: unknown): JsonRpcResponse {
  return { jsonrpc: '2.0', id, result };
}

function fail(id: string | number | null, code: number, message: string): JsonRpcResponse {
  return { jsonrpc: '2.0', id, error: { code, message } };
}

/**
 * Dispatch a single MCP JSON-RPC request against the store-scoped context.
 * Returns `null` for notifications (no response). Implements the MCP methods
 * used by Streamable-HTTP clients: initialize, ping, tools/*, resources/*,
 * prompts/*.
 */
export async function handleMcpRequest(
  request: JsonRpcRequest,
  ctx: McpContext,
): Promise<JsonRpcResponse | null> {
  const id = request.id ?? null;
  const params = (request.params ?? {}) as Record<string, unknown>;

  if (request.method.startsWith('notifications/')) return null;

  try {
    switch (request.method) {
      case 'initialize':
        return ok(id, {
          protocolVersion: MCP_PROTOCOL_VERSION,
          capabilities: { tools: {}, resources: {}, prompts: {} },
          serverInfo: MCP_SERVER_INFO,
        });

      case 'ping':
        return ok(id, {});

      case 'tools/list':
        return ok(id, {
          tools: MCP_TOOLS.map((tool) => ({
            name: tool.name,
            description: tool.description,
            inputSchema: tool.inputSchema,
          })),
        });

      case 'tools/call': {
        const name = String(params.name ?? '');
        const tool = getTool(name);
        if (!tool) return fail(id, -32602, `Unknown tool: ${name}`);
        const result = await tool.handler((params.arguments ?? {}) as Record<string, unknown>, ctx);
        return ok(id, result);
      }

      case 'resources/list':
        return ok(id, { resources: await listResources(ctx) });

      case 'resources/read': {
        const uri = String(params.uri ?? '');
        const content = await readResource(uri, ctx);
        if (!content) return fail(id, -32602, `Resource not found: ${uri}`);
        return ok(id, { contents: [content] });
      }

      case 'prompts/list':
        return ok(id, {
          prompts: MCP_PROMPTS.map((prompt) => ({
            name: prompt.name,
            description: prompt.description,
            arguments: prompt.arguments,
          })),
        });

      case 'prompts/get': {
        const name = String(params.name ?? '');
        const prompt = getPrompt(name);
        if (!prompt) return fail(id, -32602, `Unknown prompt: ${name}`);
        const built = await prompt.build((params.arguments ?? {}) as Record<string, unknown>, ctx);
        return ok(id, built);
      }

      default:
        return fail(id, -32601, `Method not found: ${request.method}`);
    }
  } catch (error) {
    return fail(id, -32603, error instanceof Error ? error.message : 'Internal error');
  }
}
