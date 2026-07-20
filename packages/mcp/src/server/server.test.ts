import { describe, expect, it } from 'vitest';

import { handleMcpRequest, MCP_PROTOCOL_VERSION, MCP_SERVER_INFO } from './index';

const ctx = { storeId: 'store_test', scopes: ['mcp'] };

describe('handleMcpRequest', () => {
  it('handles initialize', async () => {
    const response = await handleMcpRequest({ jsonrpc: '2.0', id: 1, method: 'initialize' }, ctx);
    const result = response?.result as { protocolVersion: string; serverInfo: { name: string } };
    expect(result.protocolVersion).toBe(MCP_PROTOCOL_VERSION);
    expect(result.serverInfo).toEqual(MCP_SERVER_INFO);
  });

  it('lists the four search tools', async () => {
    const response = await handleMcpRequest({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, ctx);
    const result = response?.result as { tools: { name: string }[] };
    const names = result.tools.map((tool) => tool.name);
    expect(names).toEqual([
      'knowledge_search',
      'product_search',
      'conversation_search',
      'agent_search',
    ]);
    for (const tool of result.tools) expect(tool).toHaveProperty('inputSchema');
  });

  it('lists prompts', async () => {
    const response = await handleMcpRequest({ jsonrpc: '2.0', id: 3, method: 'prompts/list' }, ctx);
    const result = response?.result as { prompts: { name: string }[] };
    expect(result.prompts.map((prompt) => prompt.name)).toContain('answer_from_knowledge');
  });

  it('answers ping', async () => {
    const response = await handleMcpRequest({ jsonrpc: '2.0', id: 4, method: 'ping' }, ctx);
    expect(response?.result).toEqual({});
  });

  it('returns null for notifications', async () => {
    const response = await handleMcpRequest(
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      ctx,
    );
    expect(response).toBeNull();
  });

  it('rejects unknown methods and tools', async () => {
    const method = await handleMcpRequest({ jsonrpc: '2.0', id: 5, method: 'does/notexist' }, ctx);
    expect(method?.error?.code).toBe(-32601);

    const tool = await handleMcpRequest(
      { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'bogus', arguments: {} } },
      ctx,
    );
    expect(tool?.error?.code).toBe(-32602);
  });
});
