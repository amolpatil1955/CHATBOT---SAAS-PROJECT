/**
 * Base prompt templates and the context-block wrapper. The full, versioned
 * prompt assembly lives in `@chatbot-pro/agent`; this module owns the pieces the
 * provider layer needs (the grounding system prompt and the KNOWLEDGE_BASE
 * markers the offline provider reads back).
 */
import { CONTEXT_BLOCK_CLOSE, CONTEXT_BLOCK_OPEN } from '../models';

/** Base grounding instructions for the storefront support assistant. */
export const SUPPORT_SYSTEM_PROMPT =
  'You are ChatBot Pro AI, a helpful support assistant. Answer using only the ' +
  'knowledge base context provided. If the answer is not in the context, say you ' +
  'could not find it — never guess or invent details. Cite sources with [n] markers.';

/** Wrap assembled context between the KNOWLEDGE_BASE markers. */
export function wrapContextBlock(context: string): string {
  return `${CONTEXT_BLOCK_OPEN}\n${context.trim()}\n${CONTEXT_BLOCK_CLOSE}`;
}

/** Build a RAG-augmented context section from pre-rendered chunk strings. */
export function buildContextPrompt(chunks: string[]): string {
  const numbered = chunks.map((chunk, index) => `[${index + 1}] ${chunk}`).join('\n\n');
  return wrapContextBlock(numbered);
}
