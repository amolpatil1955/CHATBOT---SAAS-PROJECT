/**
 * Manual verification of the retrieval fusion → context pipeline on synthetic
 * search arms (no DB / no external APIs). Run ad-hoc:
 *
 *   pnpm --filter @chatbot-pro/core verify:retrieval
 */
import { buildContext, createRerankProvider, type ContextInputChunk } from '@chatbot-pro/rag';
import { fuseHybrid, type SearchHit } from '@chatbot-pro/search';

function hit(id: string, index: number, title: string, content: string, score: number): SearchHit {
  return {
    chunkId: id,
    documentId: `doc-${title}`,
    storeId: 'store',
    chunkIndex: index,
    content,
    markdown: null,
    contentHash: `hash-${id}`,
    tokenEstimate: Math.ceil(content.length / 4),
    metadata: null,
    url: `https://harrisluxuryrealty.com/${title.toLowerCase()}`,
    title,
    source: 'WEBSITE',
    score,
  };
}

// Simulated arms for the query "what financing options are available?"
const vector = [
  hit(
    'c1',
    0,
    'Financing',
    'We partner with premier lenders to offer competitive mortgage rates and fast pre-approval.',
    0.83,
  ),
  hit(
    'c2',
    1,
    'Financing',
    'Pre-approval typically takes 48 hours and strengthens your offer.',
    0.71,
  ),
  hit(
    'c9',
    0,
    'Neighborhoods',
    'Explore waterfront estates and historic districts across the region.',
    0.42,
  ),
];
const keyword = [
  hit(
    'c1',
    0,
    'Financing',
    'We partner with premier lenders to offer competitive mortgage rates and fast pre-approval.',
    0.34,
  ),
  hit(
    'c5',
    0,
    'Buying Guide',
    'A financing checklist: budget, lender options, and closing costs.',
    0.21,
  ),
];

const fused = fuseHybrid(vector, keyword, { vectorWeight: 0.6, keywordWeight: 0.4 });

console.warn('=== HYBRID FUSION ===');
for (const [rank, candidate] of fused.entries()) {
  console.warn(
    `#${rank + 1} ${candidate.chunkId} "${candidate.title}"  ` +
      `vec=${candidate.vectorScore?.toFixed(2) ?? '—'} kw=${candidate.keywordScore?.toFixed(2) ?? '—'} ` +
      `hybrid=${candidate.hybridScore.toFixed(3)}`,
  );
}

const reranker = createRerankProvider({});
console.warn(
  `\n=== RE-RANKING ===\nprovider: ${reranker.name} (available=${reranker.available}) → falling back to hybrid order`,
);

const contextInput: ContextInputChunk[] = fused.slice(0, 4).map((candidate) => ({
  chunkId: candidate.chunkId,
  documentId: candidate.documentId,
  chunkIndex: candidate.chunkIndex,
  content: candidate.content,
  title: candidate.title,
  url: candidate.url,
  source: candidate.source,
  contentHash: candidate.contentHash,
  tokenEstimate: candidate.tokenEstimate,
  score: candidate.hybridScore,
}));
const context = buildContext(contextInput, { maxTokens: 400 });

console.warn(
  `\n=== CONTEXT (${context.totalTokens} tokens, ${context.citations.length} citations) ===`,
);
console.warn(context.context);
console.warn('\n=== CITATIONS ===');
for (const [index, citation] of context.citations.entries()) {
  console.warn(
    `[${index + 1}] ${citation.title} — ${citation.url} (score ${citation.score.toFixed(3)})`,
  );
}
