/**
 * Domain events emitted across the knowledge-base pipeline. Consumers subscribe
 * to react (progress tracking, cache busting, future webhooks) without the
 * emitter knowing who is listening.
 */

export type KnowledgeEventType =
  | 'document.created'
  | 'document.chunked'
  | 'document.embedded'
  | 'document.updated'
  | 'document.deleted';

interface EventBase {
  storeId: string;
  documentId: string;
  /** ISO timestamp, stamped at emit time. */
  at: string;
}

export interface DocumentCreatedEvent extends EventBase {
  type: 'document.created';
  url: string | null;
}

export interface DocumentChunkedEvent extends EventBase {
  type: 'document.chunked';
  chunkCount: number;
}

export interface DocumentEmbeddedEvent extends EventBase {
  type: 'document.embedded';
  vectorCount: number;
}

export interface DocumentUpdatedEvent extends EventBase {
  type: 'document.updated';
}

export interface DocumentDeletedEvent extends EventBase {
  type: 'document.deleted';
}

export type KnowledgeEvent =
  | DocumentCreatedEvent
  | DocumentChunkedEvent
  | DocumentEmbeddedEvent
  | DocumentUpdatedEvent
  | DocumentDeletedEvent;

/** Payload for a given event type (everything except the discriminant + `at`). */
export type EventPayload<T extends KnowledgeEventType> = Omit<
  Extract<KnowledgeEvent, { type: T }>,
  'type' | 'at'
>;
