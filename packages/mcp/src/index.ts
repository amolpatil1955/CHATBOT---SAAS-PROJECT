/**
 * @chatbot-pro/mcp — Model Context Protocol server for ChatBot Pro AI.
 *
 * Exposes the platform's knowledge base, products, conversations, and assistant
 * config to MCP clients (Claude and others) as tools, resources, and prompts.
 * `handleMcpRequest` implements the MCP JSON-RPC methods over a store-scoped
 * context; the dashboard mounts it at `/api/mcp` behind API-key auth.
 */
export * from './types';
export * from './server';
export * from './tools';
export * from './resources';
export * from './prompts';
