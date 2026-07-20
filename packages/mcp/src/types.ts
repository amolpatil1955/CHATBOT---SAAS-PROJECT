/** The authenticated scope an MCP request runs under. */
export interface McpContext {
  storeId: string;
  scopes: string[];
}

export interface ToolContent {
  type: 'text';
  text: string;
}

export interface McpToolResult {
  content: ToolContent[];
  isError?: boolean;
}

export interface McpToolDef {
  name: string;
  description: string;
  /** JSON Schema for the tool arguments. */
  inputSchema: Record<string, unknown>;
  handler(args: Record<string, unknown>, ctx: McpContext): Promise<McpToolResult>;
}

export interface McpResourceRef {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
}

export interface McpResourceContent {
  uri: string;
  mimeType: string;
  text: string;
}

export interface McpPromptArg {
  name: string;
  description?: string;
  required?: boolean;
}

export interface McpPromptMessage {
  role: 'user' | 'assistant';
  content: { type: 'text'; text: string };
}

export interface McpPromptDef {
  name: string;
  description: string;
  arguments: McpPromptArg[];
  build(
    args: Record<string, unknown>,
    ctx: McpContext,
  ): Promise<{ description: string; messages: McpPromptMessage[] }>;
}
