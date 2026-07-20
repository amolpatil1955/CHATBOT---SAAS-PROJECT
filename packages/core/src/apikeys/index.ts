/**
 * API keys use-case: hashed programmatic-access credentials scoped to an
 * organization/store, used to authenticate the MCP platform and public API.
 */
export { createApiKey, listApiKeys, revokeApiKey, authenticateApiKey } from './service';
export type { ApiKeyView, CreatedApiKey, ApiKeyScope } from './service';
