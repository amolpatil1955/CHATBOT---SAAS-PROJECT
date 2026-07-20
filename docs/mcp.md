# MCP Server

ChatBot Pro AI exposes each store's knowledge base to any
[Model Context Protocol](https://modelcontextprotocol.io) client through a
built-in MCP server ([`packages/mcp`](../packages/mcp)), served over Streamable
HTTP at `POST /api/mcp`.

- **Server info:** `chatbot-pro` v0.1.0
- **Transport:** JSON-RPC 2.0 over Streamable HTTP (hand-rolled dispatch; no SDK)
- **Auth:** `Authorization: Bearer <api key>` — mint keys in the dashboard
  (MCP → API keys) or via `POST /api/mcp/keys`
- **Rate limit:** per key

## Authentication

Every request must carry a valid API key:

```
Authorization: Bearer cbp_sk_live_…
```

Keys are created in the dashboard (RBAC `apikeys:manage`) and shown once at
creation. They are stored only as a SHA-256 hash; revoke via
`DELETE /api/mcp/keys/{id}`.

## Tools

| Tool                  | Description                                                           |
| --------------------- | --------------------------------------------------------------------- |
| `knowledge_search`    | Hybrid search across the store's knowledge base; returns cited chunks |
| `product_search`      | Search synced Shopify products in the knowledge base                  |
| `conversation_search` | Search prior customer conversations                                   |
| `agent_search`        | Describe the store's configured assistant and its knowledge coverage  |

Each tool takes a `query` (and optional paging/limit) and returns ranked results
with source metadata for grounding/citation.

## Resources

Content is also addressable as MCP resources:

- `knowledge://document/{id}` — an ingested document.
- `chatbot://conversation/{id}` — a stored conversation.

`resources/list` enumerates the store's documents and recent conversations;
`resources/read` returns the content for a URI.

## Prompts

| Prompt                   | Arguments        | Purpose                            |
| ------------------------ | ---------------- | ---------------------------------- |
| `answer_from_knowledge`  | `question`       | Grounded-answer prompt over the KB |
| `summarize_conversation` | `conversationId` | Summarize a stored conversation    |

## JSON-RPC methods

Standard MCP methods are dispatched: `initialize`, `tools/list`, `tools/call`,
`resources/list`, `resources/read`, `prompts/list`, `prompts/get`.

### Example: call a tool

```bash
curl -sS https://your-app.example.com/api/mcp \
  -H "Authorization: Bearer cbp_sk_live_…" \
  -H "Content-Type: application/json" \
  -d '{
        "jsonrpc": "2.0",
        "id": 1,
        "method": "tools/call",
        "params": {
          "name": "knowledge_search",
          "arguments": { "query": "return policy" }
        }
      }'
```

## Connecting a client

Point any MCP client at the Streamable-HTTP endpoint with the bearer token, e.g.
in a client that reads `.mcp.json`:

```json
{
  "mcpServers": {
    "chatbot-pro": {
      "type": "http",
      "url": "https://your-app.example.com/api/mcp",
      "headers": { "Authorization": "Bearer cbp_sk_live_…" }
    }
  }
}
```

## Errors

Failures use JSON-RPC error objects. Missing/invalid auth → `401`; exceeding the
per-key rate limit → `429` with `Retry-After`.
