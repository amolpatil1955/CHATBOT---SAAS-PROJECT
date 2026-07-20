import { CONTEXT_BLOCK_CLOSE, CONTEXT_BLOCK_OPEN, GROUNDED_NO_ANSWER } from '../models';
import { estimateCostUsd } from '../pricing';
import { estimateRequestTokens, estimateTokens } from '../tokens';

import type {
  ChatCompletionRequest,
  ChatCompletionResult,
  ChatProvider,
  ChatStreamEvent,
  CostEstimate,
  ProviderHealth,
  TokenUsage,
} from '../types';

interface Passage {
  n: number;
  body: string;
}

const STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'are',
  'you',
  'your',
  'with',
  'what',
  'how',
  'can',
  'does',
  'this',
  'that',
  'have',
  'has',
  'from',
  'about',
  'when',
  'where',
  'which',
  'will',
  'was',
  'were',
  'our',
  'their',
]);

function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(
    (word) => word.length > 2 && !STOPWORDS.has(word),
  );
}

/** Pull the passages the prompt builder wrote between the KNOWLEDGE_BASE markers. */
function parsePassages(system: string): Passage[] {
  const start = system.indexOf(CONTEXT_BLOCK_OPEN);
  const end = system.indexOf(CONTEXT_BLOCK_CLOSE);
  if (start === -1 || end === -1 || end <= start) return [];
  const block = system.slice(start + CONTEXT_BLOCK_OPEN.length, end);

  const passages: Passage[] = [];
  const regex = /\[(\d+)\][^\n]*\n([\s\S]*?)(?=\n\[\d+\]|$)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(block)) !== null) {
    const n = Number(match[1]);
    const body = (match[2] ?? '').trim();
    if (Number.isFinite(n) && body) passages.push({ n, body });
  }
  return passages;
}

/** First one or two sentences of a passage, capped in length. */
function leadingSentences(body: string, maxChars = 320): string {
  const sentences = body
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?])\s+/);
  let out = '';
  for (const sentence of sentences) {
    if (out && out.length + sentence.length + 1 > maxChars) break;
    out = out ? `${out} ${sentence}` : sentence;
    if (out.length >= maxChars) break;
  }
  return out;
}

/**
 * Offline, deterministic chat provider. Composes a grounded, cited answer purely
 * from the retrieved passages embedded in the system prompt — no live LLM. Lets
 * the full conversation pipeline (streaming, citations, persistence, analytics)
 * run end-to-end in dev/CI without an `ANTHROPIC_API_KEY`. Never hallucinates:
 * if there are no passages, it says the information could not be found.
 */
export class GroundedFallbackChatProvider implements ChatProvider {
  readonly name = 'grounded-fallback';
  readonly offline = true;
  readonly defaultModel = 'grounded-extractive';

  private composeAnswer(request: ChatCompletionRequest): string {
    const passages = parsePassages(request.system ?? '');
    if (passages.length === 0) return GROUNDED_NO_ANSWER;

    const lastUser = [...request.messages].reverse().find((message) => message.role === 'user');
    const questionTokens = new Set(tokenize(lastUser?.content ?? ''));

    // Rank passages by keyword overlap with the question; keep retrieval order on ties.
    const ranked = passages
      .map((passage, index) => {
        const overlap = tokenize(passage.body).reduce(
          (count, token) => count + (questionTokens.has(token) ? 1 : 0),
          0,
        );
        return { passage, index, overlap };
      })
      .sort((a, b) => b.overlap - a.overlap || a.index - b.index);

    const selected = ranked.slice(0, ranked[0] && ranked[0].overlap > 0 ? 2 : 1);
    const parts = selected.map(({ passage }) => `${leadingSentences(passage.body)} [${passage.n}]`);
    return parts.join(' ');
  }

  async complete(request: ChatCompletionRequest): Promise<ChatCompletionResult> {
    const content = this.composeAnswer(request);
    return {
      content,
      model: this.defaultModel,
      finishReason: 'stop',
      usage: {
        inputTokens: estimateRequestTokens(request),
        outputTokens: estimateTokens(content),
      },
    };
  }

  async *stream(request: ChatCompletionRequest): AsyncIterable<ChatStreamEvent> {
    const content = this.composeAnswer(request);
    const usage: TokenUsage = {
      inputTokens: estimateRequestTokens(request),
      outputTokens: estimateTokens(content),
    };

    // Emit word-by-word so the client renders a live typing effect.
    const words = content.split(/(\s+)/);
    let streamed = '';
    for (const word of words) {
      if (request.signal?.aborted) {
        yield {
          type: 'done',
          content: streamed,
          model: this.defaultModel,
          finishReason: 'cancelled',
          usage,
        };
        return;
      }
      if (word === '') continue;
      streamed += word;
      yield { type: 'delta', text: word };
    }

    yield { type: 'done', content, model: this.defaultModel, finishReason: 'stop', usage };
  }

  countTokens(request: Pick<ChatCompletionRequest, 'system' | 'messages'>): number {
    return estimateRequestTokens(request);
  }

  estimateCost(model: string, usage: TokenUsage): CostEstimate {
    return estimateCostUsd(model, usage);
  }

  async health(): Promise<ProviderHealth> {
    return {
      ok: true,
      provider: this.name,
      model: this.defaultModel,
      offline: true,
      latencyMs: 0,
      message: 'Offline grounded fallback — set ANTHROPIC_API_KEY for live generation.',
    };
  }
}
