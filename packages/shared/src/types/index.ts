/**
 * Cross-cutting domain types shared across apps and packages.
 * Placeholder definitions only — no persistence or business rules yet.
 */

/** Branded ID helper to prevent mixing identifiers of different entities. */
export type Brand<T, B extends string> = T & { readonly __brand: B };

export type ShopId = Brand<string, 'ShopId'>;
export type UserId = Brand<string, 'UserId'>;
export type ConversationId = Brand<string, 'ConversationId'>;
export type DocumentId = Brand<string, 'DocumentId'>;

/** Subscription tiers offered by ChatBot Pro AI. */
export type PlanTier = 'free' | 'starter' | 'pro' | 'business' | 'enterprise';

/** A single message within a chat conversation. */
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: string;
}

/** Standard shape for paginated API responses. */
export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** Discriminated result type for operations that can fail without throwing. */
export type Result<T, E = Error> = { ok: true; value: T } | { ok: false; error: E };

/** Makes selected keys of T optional. */
export type PartialBy<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

/** Deeply readonly variant of T. */
export type DeepReadonly<T> = {
  readonly [K in keyof T]: T[K] extends object ? DeepReadonly<T[K]> : T[K];
};
