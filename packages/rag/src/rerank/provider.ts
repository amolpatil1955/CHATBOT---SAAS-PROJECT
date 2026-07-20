export interface RerankDocument {
  id: string;
  text: string;
}

export interface RerankScore {
  id: string;
  score: number;
}

/** Vendor-agnostic re-ranking contract. `available` gates real network calls;
 * when false the pipeline falls back to the fused hybrid order. */
export interface RerankProvider {
  readonly name: string;
  readonly available: boolean;
  rerank(query: string, documents: RerankDocument[], topN?: number): Promise<RerankScore[]>;
}

interface RerankApiResponse {
  results: { index: number; relevance_score: number }[];
}

/** Shared REST call used by the Cohere + Jina providers (identical shape). */
async function callRerankApi(
  url: string,
  apiKey: string,
  body: Record<string, unknown>,
  documents: RerankDocument[],
  timeoutMs: number,
): Promise<RerankScore[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error(`Rerank error ${response.status}: ${detail.slice(0, 200)}`);
    }
    const json = (await response.json()) as RerankApiResponse;
    return json.results
      .map((result) => {
        const document = documents[result.index];
        return document ? { id: document.id, score: result.relevance_score } : null;
      })
      .filter((score): score is RerankScore => score !== null);
  } finally {
    clearTimeout(timer);
  }
}

export interface CohereRerankConfig {
  apiKey: string;
  model?: string;
  baseUrl?: string;
  timeoutMs?: number;
}

export class CohereRerankProvider implements RerankProvider {
  readonly name = 'cohere';
  readonly available = true;
  private readonly apiKey: string;
  private readonly model: string;
  private readonly url: string;
  private readonly timeoutMs: number;

  constructor(config: CohereRerankConfig) {
    this.apiKey = config.apiKey;
    this.model = config.model ?? 'rerank-v3.5';
    this.url = `${(config.baseUrl ?? 'https://api.cohere.com').replace(/\/$/, '')}/v2/rerank`;
    this.timeoutMs = config.timeoutMs ?? 15_000;
  }

  async rerank(query: string, documents: RerankDocument[], topN?: number): Promise<RerankScore[]> {
    if (documents.length === 0) return [];
    return callRerankApi(
      this.url,
      this.apiKey,
      {
        model: this.model,
        query,
        documents: documents.map((doc) => doc.text),
        top_n: topN ?? documents.length,
      },
      documents,
      this.timeoutMs,
    );
  }
}

export interface JinaRerankConfig {
  apiKey: string;
  model?: string;
  baseUrl?: string;
  timeoutMs?: number;
}

export class JinaRerankProvider implements RerankProvider {
  readonly name = 'jina';
  readonly available = true;
  private readonly apiKey: string;
  private readonly model: string;
  private readonly url: string;
  private readonly timeoutMs: number;

  constructor(config: JinaRerankConfig) {
    this.apiKey = config.apiKey;
    this.model = config.model ?? 'jina-reranker-v2-base-multilingual';
    this.url = `${(config.baseUrl ?? 'https://api.jina.ai').replace(/\/$/, '')}/v1/rerank`;
    this.timeoutMs = config.timeoutMs ?? 15_000;
  }

  async rerank(query: string, documents: RerankDocument[], topN?: number): Promise<RerankScore[]> {
    if (documents.length === 0) return [];
    return callRerankApi(
      this.url,
      this.apiKey,
      {
        model: this.model,
        query,
        documents: documents.map((doc) => doc.text),
        top_n: topN ?? documents.length,
      },
      documents,
      this.timeoutMs,
    );
  }
}

/** Fallback provider — no external call; preserves the incoming (hybrid) order. */
export class NoopRerankProvider implements RerankProvider {
  readonly name = 'none';
  readonly available = false;

  async rerank(_query: string, documents: RerankDocument[]): Promise<RerankScore[]> {
    const total = documents.length;
    return documents.map((doc, index) => ({
      id: doc.id,
      score: total === 0 ? 0 : (total - index) / total,
    }));
  }
}

export interface RerankProviderConfig {
  provider?: 'cohere' | 'jina';
  cohereApiKey?: string | null;
  jinaApiKey?: string | null;
  cohereModel?: string;
  jinaModel?: string;
  timeoutMs?: number;
}

/** Resolve a re-ranker: honor a forced provider, else prefer Cohere, then Jina,
 * else the no-op fallback. Providers are swappable. */
export function createRerankProvider(config: RerankProviderConfig = {}): RerankProvider {
  const timeout = config.timeoutMs ?? 15_000;
  const cohere = (): RerankProvider =>
    new CohereRerankProvider({
      apiKey: config.cohereApiKey!,
      timeoutMs: timeout,
      ...(config.cohereModel ? { model: config.cohereModel } : {}),
    });
  const jina = (): RerankProvider =>
    new JinaRerankProvider({
      apiKey: config.jinaApiKey!,
      timeoutMs: timeout,
      ...(config.jinaModel ? { model: config.jinaModel } : {}),
    });

  if (config.provider === 'cohere' && config.cohereApiKey) return cohere();
  if (config.provider === 'jina' && config.jinaApiKey) return jina();
  if (!config.provider) {
    if (config.cohereApiKey) return cohere();
    if (config.jinaApiKey) return jina();
  }
  return new NoopRerankProvider();
}
