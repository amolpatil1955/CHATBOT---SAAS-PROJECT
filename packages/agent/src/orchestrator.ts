import { createChatProvider, estimateTokens } from '@chatbot-pro/ai';
import {
  buildMemoryWindow,
  conversationRepository,
  shouldSummarize,
  summarizeDialog,
} from '@chatbot-pro/conversation';
import { search } from '@chatbot-pro/core/retrieval';
import { resolveDashboardStore } from '@chatbot-pro/core/store';

import { getCircuitBreaker } from './circuit-breaker';
import { resolveAgentConfig, resolveProviderKeys } from './config';
import { buildPrompt } from './prompt-builder';
import { filterOutput, inspectInput } from './safety';

import type { ChatDiagnostics, ChatResult, ChatStreamUpdate, ChatTurnInput } from './types';
import type {
  ChatCompletionRequest,
  ChatFinishReason,
  ChatMessageInput,
  TokenUsage,
} from '@chatbot-pro/ai';
import type { StoredCitation } from '@chatbot-pro/conversation';

/** Derive a short conversation title from the opening message. */
function deriveTitle(message: string): string {
  const clean = message.replace(/\s+/g, ' ').trim();
  return clean.length > 48 ? `${clean.slice(0, 47)}…` : clean;
}

/**
 * The full chat pipeline as an async generator:
 *
 *   validate → resolve conversation → persist user turn → memory window →
 *   hybrid retrieval → build grounded prompt → provider streaming (with
 *   circuit breaker + cancellation) → output filter → persist assistant turn
 *   (with full provenance) → roll up summary → emit diagnostics.
 *
 * Every stage is grounded: below the confidence threshold the assistant reports
 * that it could not find the information rather than answering from prior
 * knowledge.
 */
export async function* streamChat(input: ChatTurnInput): AsyncGenerator<ChatStreamUpdate> {
  const startedAt = Date.now();
  const agent = resolveAgentConfig(input.agent);
  const model = input.model ?? agent.model;
  const keys = resolveProviderKeys();

  // ── Safety: validate + sanitize input ────────────────────────────────
  const inspection = inspectInput(input.message);
  if (!inspection.ok) {
    yield { type: 'error', message: 'Your message is empty or invalid.', code: 'invalid_input' };
    return;
  }
  const userText = inspection.sanitized;

  // ── Resolve store + conversation ─────────────────────────────────────
  const storeId = input.storeId ?? (await resolveDashboardStore());

  let conversation = input.conversationId
    ? await conversationRepository.get(input.conversationId, storeId)
    : null;
  if (input.conversationId && !conversation) {
    yield { type: 'error', message: 'Conversation not found.', code: 'not_found' };
    return;
  }
  if (!conversation) {
    conversation = await conversationRepository.create({
      storeId,
      model,
      agentId: agent.id,
      title: deriveTitle(userText),
      ...(input.visitorId ? { visitorId: input.visitorId } : {}),
      ...(input.visitor ? { metadata: { visitor: input.visitor } } : {}),
    });
  }
  const conversationId = conversation.id;

  // ── Persist user turn ────────────────────────────────────────────────
  const userMessage = await conversationRepository.appendMessage({
    conversationId,
    role: 'USER',
    content: userText,
    metadata: { flagged: inspection.flagged, reasons: inspection.reasons },
  });
  yield { type: 'start', conversationId, userMessageId: userMessage.id };

  // ── Short-term memory window (prior turns only) ──────────────────────
  const history = await conversationRepository.getDialogMessages(conversationId);
  const prior = history.filter((message) => message.id !== userMessage.id);
  const memory = buildMemoryWindow(prior, { tokenBudget: agent.memoryTokenBudget });

  // ── Hybrid retrieval ─────────────────────────────────────────────────
  // The agent automatically searches ALL of the store's knowledge sources —
  // websites, PDFs, Shopify, and manual docs alike. `sources`/`documentIds` are
  // deliberately omitted so retrieval is never narrowed; attaching a source is
  // all it takes for the agent to use it (no per-agent configuration).
  const retrievalStart = Date.now();
  const retrieval = await search(userText, {
    storeId,
    topK: agent.topK,
    rerank: agent.rerank,
    contextTokens: agent.contextTokens,
    minSimilarity: agent.similarityThreshold,
  });
  const retrievalMs = Date.now() - retrievalStart;
  const topScore = retrieval.results[0]?.score ?? 0;
  const confident = retrieval.results.length > 0 && topScore >= agent.confidenceThreshold;

  yield {
    type: 'retrieval',
    citations: confident ? retrieval.citations : [],
    contextTokens: confident ? retrieval.contextTokens : 0,
    confident,
    ...(input.developer ? { results: retrieval.results } : {}),
  };

  // ── Build grounded prompt ────────────────────────────────────────────
  const prompt = buildPrompt({
    agent,
    context: confident ? retrieval.context : '',
    hasContext: confident,
    summary: conversation.summary,
  });

  // ── Provider + request ───────────────────────────────────────────────
  const provider = createChatProvider({
    model,
    groqApiKey: keys.groqApiKey,
    anthropicApiKey: keys.anthropicApiKey,
    openaiApiKey: keys.openaiApiKey,
  });

  const messages: ChatMessageInput[] = [...memory.messages, { role: 'user', content: userText }];
  const request: ChatCompletionRequest = {
    model,
    system: prompt.system,
    messages,
    maxTokens: agent.maxTokens,
    temperature: agent.temperature,
    ...(input.signal ? { signal: input.signal } : {}),
  };

  // ── Circuit breaker ──────────────────────────────────────────────────
  const breaker = getCircuitBreaker(provider.name);
  if (!breaker.canRequest()) {
    yield {
      type: 'error',
      message: 'The assistant is temporarily unavailable. Please try again shortly.',
      code: 'circuit_open',
    };
    return;
  }

  // ── Stream generation ────────────────────────────────────────────────
  const genStart = Date.now();
  let firstTokenMs = 0;
  let rawContent = '';
  let usage: TokenUsage = { inputTokens: 0, outputTokens: 0 };
  let finishReason: ChatFinishReason = 'stop';
  let streamError: string | null = null;

  try {
    for await (const event of provider.stream(request)) {
      if (event.type === 'delta') {
        if (firstTokenMs === 0) firstTokenMs = Date.now() - genStart;
        rawContent += event.text;
        yield { type: 'token', text: event.text };
      } else {
        usage = event.usage;
        finishReason = event.finishReason;
        if (event.content) rawContent = event.content;
      }
    }
    breaker.recordSuccess();
  } catch (error) {
    breaker.recordFailure();
    finishReason = 'error';
    streamError = error instanceof Error ? error.message : 'Generation failed.';
  }

  const generationMs = Date.now() - genStart;
  const totalMs = Date.now() - startedAt;
  const finalContent = filterOutput(rawContent).trim();

  // ── Hard failure with no partial output ──────────────────────────────
  if (streamError && finalContent === '') {
    await conversationRepository.appendMessage({
      conversationId,
      role: 'ASSISTANT',
      content: agent.fallbackMessage,
      model,
      promptVersion: prompt.version,
      promptHash: prompt.hash,
      finishReason: 'error',
      error: streamError,
      latencyMs: totalMs,
      metadata: { confident, offline: provider.offline },
    });
    yield { type: 'error', message: streamError, code: 'generation_error' };
    return;
  }

  // ── Token accounting + cost ──────────────────────────────────────────
  if (usage.inputTokens === 0) {
    usage.inputTokens = provider.countTokens({ model, system: prompt.system, messages });
  }
  if (usage.outputTokens === 0) usage.outputTokens = estimateTokens(finalContent);
  const totalTokens = usage.inputTokens + usage.outputTokens;
  const cost = provider.estimateCost(model, usage);

  const storedCitations: StoredCitation[] = confident
    ? retrieval.citations.map((citation) => ({
        documentId: citation.documentId,
        chunkId: citation.chunkId,
        title: citation.title,
        url: citation.url,
        source: citation.source,
        score: citation.score,
        media: citation.media ?? null,
      }))
    : [];

  // ── Persist assistant turn (full provenance) ─────────────────────────
  const assistantMessage = await conversationRepository.appendMessage({
    conversationId,
    role: 'ASSISTANT',
    content: finalContent,
    retrievedChunkIds: confident ? retrieval.results.map((result) => result.chunkId) : [],
    citations: storedCitations,
    promptVersion: prompt.version,
    promptHash: prompt.hash,
    model,
    latencyMs: totalMs,
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    totalTokens,
    costUsd: cost.totalCostUsd,
    finishReason,
    metadata: { confident, offline: provider.offline, flagged: inspection.flagged, topScore },
  });

  // ── Roll up conversation summary ─────────────────────────────────────
  if (memory.droppedCount > 0 || shouldSummarize(conversation.messageCount + 2)) {
    const summary = summarizeDialog(conversation.summary, memory.dropped);
    if (summary && summary !== conversation.summary) {
      await conversationRepository.setSummary(conversationId, summary);
    }
  }

  const diagnostics: ChatDiagnostics = {
    provider: provider.name,
    model,
    offline: provider.offline,
    finishReason,
    promptVersion: prompt.version,
    promptHash: prompt.hash,
    systemPrompt: input.developer ? prompt.system : null,
    retrieval: {
      results: input.developer ? retrieval.results : [],
      citations: retrieval.citations,
      contextTokens: retrieval.contextTokens,
      reranked: retrieval.reranked,
      rerankProvider: retrieval.rerankProvider,
      cached: retrieval.cached,
      topScore,
      confident,
      timings: retrieval.timings,
    },
    tokens: {
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      totalTokens,
      contextTokens: confident ? retrieval.contextTokens : 0,
      historyTokens: memory.windowTokens,
    },
    cost,
    timeline: { retrievalMs, firstTokenMs, generationMs, totalMs },
    safety: { flagged: inspection.flagged, reasons: inspection.reasons },
  };

  yield { type: 'done', message: assistantMessage, diagnostics };
}

/** Non-streaming convenience wrapper — runs the pipeline and returns the result. */
export async function chat(input: ChatTurnInput): Promise<ChatResult> {
  let conversationId = '';
  let userMessageId = '';
  let result: ChatResult | null = null;
  let error: string | null = null;

  for await (const update of streamChat(input)) {
    if (update.type === 'start') {
      conversationId = update.conversationId;
      userMessageId = update.userMessageId;
    } else if (update.type === 'done') {
      result = {
        conversationId,
        userMessageId,
        message: update.message,
        diagnostics: update.diagnostics,
      };
    } else if (update.type === 'error') {
      error = update.message;
    }
  }

  if (!result) throw new Error(error ?? 'Chat failed.');
  return result;
}
