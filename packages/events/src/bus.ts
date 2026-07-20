import { noopLogger } from '@chatbot-pro/shared/logger';

import type { EventPayload, KnowledgeEvent, KnowledgeEventType } from './types';
import type { Logger } from '@chatbot-pro/shared/logger';

export type EventHandler<E extends KnowledgeEvent = KnowledgeEvent> = (
  event: E,
) => void | Promise<void>;

export interface EventBus {
  /** Emit an event (fire-and-forget). Handlers run asynchronously; one failing
   * handler never affects the emitter or other handlers. */
  emit<T extends KnowledgeEventType>(type: T, payload: EventPayload<T>): void;
  /** Subscribe to one event type. Returns an unsubscribe function. */
  on<T extends KnowledgeEventType>(
    type: T,
    handler: EventHandler<Extract<KnowledgeEvent, { type: T }>>,
  ): () => void;
  /** Subscribe to every event. Returns an unsubscribe function. */
  onAny(handler: EventHandler): () => void;
}

export interface EventBusOptions {
  logger?: Logger;
}

class InMemoryEventBus implements EventBus {
  private readonly handlers = new Map<KnowledgeEventType, Set<EventHandler>>();
  private readonly anyHandlers = new Set<EventHandler>();
  private readonly logger: Logger;

  constructor(options: EventBusOptions = {}) {
    this.logger = options.logger ?? noopLogger;
  }

  emit<T extends KnowledgeEventType>(type: T, payload: EventPayload<T>): void {
    const event = { type, at: new Date().toISOString(), ...payload } as Extract<
      KnowledgeEvent,
      { type: T }
    >;

    const targets = [...(this.handlers.get(type) ?? []), ...this.anyHandlers];
    for (const handler of targets) {
      // Run out-of-band so a slow/failing subscriber can't block the emitter.
      void Promise.resolve()
        .then(() => handler(event))
        .catch((error: unknown) => {
          this.logger.warn('Event handler failed', { type, error });
        });
    }
  }

  on<T extends KnowledgeEventType>(
    type: T,
    handler: EventHandler<Extract<KnowledgeEvent, { type: T }>>,
  ): () => void {
    let set = this.handlers.get(type);
    if (!set) {
      set = new Set();
      this.handlers.set(type, set);
    }
    const generic = handler as EventHandler;
    set.add(generic);
    return () => set.delete(generic);
  }

  onAny(handler: EventHandler): () => void {
    this.anyHandlers.add(handler);
    return () => this.anyHandlers.delete(handler);
  }
}

export function createEventBus(options?: EventBusOptions): EventBus {
  return new InMemoryEventBus(options);
}

// Process-wide singleton (cached across Next.js hot-reloads).
const globalForEvents = globalThis as unknown as { __knowledgeEventBus?: EventBus };

export const knowledgeEventBus: EventBus = globalForEvents.__knowledgeEventBus ?? createEventBus();

if (!globalForEvents.__knowledgeEventBus) {
  globalForEvents.__knowledgeEventBus = knowledgeEventBus;
}
