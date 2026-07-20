import type { ConversationState, MessageRole } from '@chatbot-pro/database';

/** A citation attached to an assistant message (stored as JSON). */
export interface StoredCitation {
  documentId: string;
  chunkId: string;
  title: string | null;
  url: string | null;
  source: string;
  score: number;
  /** Images/product details, so reloaded conversations still render cards. */
  media?: {
    images?: string[];
    product?: {
      name: string;
      description: string | null;
      price: string | null;
      image: string | null;
      url: string;
    };
  } | null;
}

/** A conversation as returned by the repository. */
export interface ConversationRecord {
  id: string;
  storeId: string;
  visitorId: string | null;
  title: string | null;
  state: ConversationState;
  summary: string | null;
  agentId: string | null;
  model: string | null;
  metadata: unknown;
  messageCount: number;
  totalTokens: number;
  totalCostUsd: number;
  lastMessageAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** A message as returned by the repository. */
export interface MessageRecord {
  id: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  pinned: boolean;
  retrievedChunkIds: string[];
  citations: StoredCitation[] | null;
  promptVersion: string | null;
  promptHash: string | null;
  model: string | null;
  latencyMs: number | null;
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  costUsd: number | null;
  finishReason: string | null;
  error: string | null;
  metadata: unknown;
  createdAt: string;
}

export interface CreateConversationInput {
  storeId: string;
  title?: string;
  visitorId?: string;
  agentId?: string;
  model?: string;
  metadata?: unknown;
}

export interface AppendMessageInput {
  conversationId: string;
  role: MessageRole;
  content: string;
  pinned?: boolean;
  retrievedChunkIds?: string[];
  citations?: StoredCitation[];
  promptVersion?: string;
  promptHash?: string;
  model?: string;
  latencyMs?: number;
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  costUsd?: number;
  finishReason?: string;
  error?: string;
  metadata?: unknown;
}

export interface ListConversationsOptions {
  storeId: string;
  state?: ConversationState;
  limit?: number;
  cursor?: string;
}

export interface ConversationSearchResult {
  conversation: ConversationRecord;
  snippet: string;
}
