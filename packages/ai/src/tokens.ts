import type { ChatCompletionRequest } from './types';

/**
 * Fast, dependency-free token estimate (~4 chars/token). Deliberately local so
 * budgeting and trimming stay synchronous and offline. Actual billed usage
 * always comes back from the provider response — this is only for pre-flight
 * sizing (memory windows, context budgets, cost previews).
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

/** Estimate the input tokens for a full request (system + turns + overhead). */
export function estimateRequestTokens(
  request: Pick<ChatCompletionRequest, 'system' | 'messages'>,
): number {
  let total = request.system ? estimateTokens(request.system) : 0;
  for (const message of request.messages) {
    // +4 approximates per-message role/formatting overhead.
    total += estimateTokens(message.content) + 4;
  }
  return total;
}
