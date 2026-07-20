'use client';

import { useCallback, useRef, useState } from 'react';

/** A product discovered on a knowledge-base source page. */
export interface UiProduct {
  name: string;
  description: string | null;
  price: string | null;
  image: string | null;
  url: string;
}

export interface UiCitation {
  documentId: string;
  chunkId: string;
  title: string | null;
  url: string | null;
  source: string;
  score: number;
  /** Images/product details captured while training on the website. */
  media?: { images?: string[]; product?: UiProduct } | null;
}

export interface UiRetrievedChunk {
  chunkId: string;
  documentId: string;
  chunkIndex: number;
  content: string;
  title: string | null;
  url: string | null;
  source: string;
  tokenEstimate: number;
  vectorScore: number | null;
  keywordScore: number | null;
  hybridScore: number;
  rerankScore: number | null;
  score: number;
  rank: number;
}

export interface UiDiagnostics {
  provider: string;
  model: string;
  offline: boolean;
  finishReason: string;
  promptVersion: string;
  promptHash: string;
  systemPrompt: string | null;
  retrieval: {
    results: UiRetrievedChunk[];
    contextTokens: number;
    reranked: boolean;
    rerankProvider: string;
    cached: boolean;
    topScore: number;
    confident: boolean;
    timings: {
      embeddingMs: number;
      vectorMs: number;
      keywordMs: number;
      rerankMs: number;
      contextMs: number;
      totalMs: number;
    };
  };
  tokens: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    contextTokens: number;
    historyTokens: number;
  };
  cost: { inputCostUsd: number; outputCostUsd: number; totalCostUsd: number };
  timeline: { retrievalMs: number; firstTokenMs: number; generationMs: number; totalMs: number };
}

export interface UiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: UiCitation[];
  diagnostics?: UiDiagnostics;
  pending?: boolean;
  streaming?: boolean;
  error?: boolean;
  createdAt?: string;
}

export interface SendOptions {
  model?: string;
  developer: boolean;
  settings: {
    systemPrompt?: string;
    temperature: number;
    topK: number;
    rerank: boolean;
    similarityThreshold: number;
  };
}

let counter = 0;
function nextId(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now()}-${counter}`;
}

interface RawUpdate {
  type: 'start' | 'retrieval' | 'token' | 'done' | 'error';
  conversationId?: string;
  citations?: UiCitation[];
  confident?: boolean;
  text?: string;
  message?: { id: string; content: string; createdAt: string } | string;
  code?: string;
  diagnostics?: UiDiagnostics;
}

export function useChat() {
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const patchMessage = useCallback((id: string, patch: Partial<UiMessage>) => {
    setMessages((prev) =>
      prev.map((message) => (message.id === id ? { ...message, ...patch } : message)),
    );
  }, []);

  const send = useCallback(
    async (text: string, options: SendOptions) => {
      const trimmed = text.trim();
      if (trimmed === '' || streaming) return;

      setError(null);
      setStreaming(true);

      const userMessage: UiMessage = { id: nextId('u'), role: 'user', content: trimmed };
      const assistantId = nextId('a');
      const assistantMessage: UiMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        pending: true,
      };
      setMessages((prev) => [...prev, userMessage, assistantMessage]);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            message: trimmed,
            conversationId,
            model: options.model,
            developer: options.developer,
            agent: options.settings,
          }),
        });

        if (!response.ok || !response.body) {
          const data = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error ?? `Request failed (${response.status}).`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let content = '';

        const dispatch = (update: RawUpdate): void => {
          switch (update.type) {
            case 'start':
              if (update.conversationId) setConversationId(update.conversationId);
              break;
            case 'retrieval':
              patchMessage(assistantId, {
                citations: update.citations ?? [],
                pending: true,
                streaming: true,
              });
              break;
            case 'token':
              content += update.text ?? '';
              patchMessage(assistantId, { content, pending: false, streaming: true });
              break;
            case 'done': {
              const done = typeof update.message === 'object' ? update.message : undefined;
              patchMessage(assistantId, {
                content: done?.content ?? content,
                pending: false,
                streaming: false,
                ...(update.diagnostics ? { diagnostics: update.diagnostics } : {}),
                ...(done?.createdAt ? { createdAt: done.createdAt } : {}),
              });
              break;
            }
            case 'error':
              patchMessage(assistantId, {
                content: content || 'Something went wrong generating a response.',
                pending: false,
                streaming: false,
                error: true,
              });
              setError(typeof update.message === 'string' ? update.message : 'Generation failed.');
              break;
          }
        };

        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let boundary = buffer.indexOf('\n\n');
          while (boundary !== -1) {
            const block = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary + 2);
            boundary = buffer.indexOf('\n\n');
            const line = block.split('\n').find((entry) => entry.startsWith('data:'));
            if (!line) continue;
            try {
              dispatch(JSON.parse(line.slice(5).trim()) as RawUpdate);
            } catch {
              /* ignore malformed frame */
            }
          }
        }
      } catch (err) {
        if (controller.signal.aborted) {
          patchMessage(assistantId, { pending: false, streaming: false });
        } else {
          const messageText = err instanceof Error ? err.message : 'Could not reach the server.';
          setError(messageText);
          patchMessage(assistantId, {
            pending: false,
            streaming: false,
            error: true,
            content: messageText,
          });
        }
      } finally {
        abortRef.current = null;
        setStreaming(false);
      }
    },
    [conversationId, streaming, patchMessage],
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
    setConversationId(null);
    setError(null);
  }, []);

  const loadConversation = useCallback(async (id: string) => {
    abortRef.current?.abort();
    setError(null);
    try {
      const response = await fetch(`/api/chat/conversations/${id}`);
      const data = (await response.json()) as {
        error?: string;
        messages?: {
          id: string;
          role: 'USER' | 'ASSISTANT' | 'SYSTEM';
          content: string;
          citations: UiCitation[] | null;
          model: string | null;
          inputTokens: number | null;
          outputTokens: number | null;
          totalTokens: number | null;
          costUsd: number | null;
          latencyMs: number | null;
          finishReason: string | null;
          promptVersion: string | null;
          promptHash: string | null;
          createdAt: string;
        }[];
      };
      if (!response.ok || !data.messages) {
        setError(data.error ?? 'Failed to load conversation.');
        return;
      }
      setConversationId(id);
      setMessages(
        data.messages
          .filter((message) => message.role !== 'SYSTEM')
          .map((message) => ({
            id: message.id,
            role: message.role === 'USER' ? 'user' : 'assistant',
            content: message.content,
            createdAt: message.createdAt,
            ...(message.citations ? { citations: message.citations } : {}),
            ...(message.role === 'ASSISTANT'
              ? {
                  diagnostics: buildStoredDiagnostics(message),
                }
              : {}),
          })),
      );
    } catch {
      setError('Could not reach the server.');
    }
  }, []);

  return { messages, conversationId, streaming, error, send, stop, reset, loadConversation };
}

/** Reconstruct a light diagnostics object from a persisted assistant message. */
function buildStoredDiagnostics(message: {
  model: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  costUsd: number | null;
  latencyMs: number | null;
  finishReason: string | null;
  promptVersion: string | null;
  promptHash: string | null;
}): UiDiagnostics {
  return {
    provider: 'stored',
    model: message.model ?? 'unknown',
    offline: false,
    finishReason: message.finishReason ?? 'stop',
    promptVersion: message.promptVersion ?? '—',
    promptHash: message.promptHash ?? '—',
    systemPrompt: null,
    retrieval: {
      results: [],
      contextTokens: 0,
      reranked: false,
      rerankProvider: '—',
      cached: false,
      topScore: 0,
      confident: true,
      timings: { embeddingMs: 0, vectorMs: 0, keywordMs: 0, rerankMs: 0, contextMs: 0, totalMs: 0 },
    },
    tokens: {
      inputTokens: message.inputTokens ?? 0,
      outputTokens: message.outputTokens ?? 0,
      totalTokens: message.totalTokens ?? 0,
      contextTokens: 0,
      historyTokens: 0,
    },
    cost: { inputCostUsd: 0, outputCostUsd: 0, totalCostUsd: message.costUsd ?? 0 },
    timeline: { retrievalMs: 0, firstTokenMs: 0, generationMs: 0, totalMs: message.latencyMs ?? 0 },
  };
}
