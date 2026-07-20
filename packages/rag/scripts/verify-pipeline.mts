/**
 * Manual verification of the processing pipeline: markdown → semantic chunks →
 * embeddings. Uses the deterministic provider (no API key needed). Run ad-hoc:
 *
 *   pnpm --filter @chatbot-pro/rag verify:pipeline
 */
import { createEmbeddingProvider } from '@chatbot-pro/ai';

import { EmbeddingService, chunkDocument } from '../src/index.ts';

const markdown = `# Harris Luxury Realty

We help buyers find extraordinary homes. Our agents specialize in waterfront estates, historic properties, and modern architectural gems across the region.

## Financing

We partner with premier lenders to offer competitive rates. Pre-approval takes about 48 hours and gives you a decisive edge in a competitive market.

## Scheduling a viewing

Book a private tour online or call our concierge. Virtual walkthroughs are available for every active listing, so you can explore from anywhere before visiting in person.

${'Additional neighborhood detail about schools, parks, and commute times. '.repeat(20)}`;

const chunks = chunkDocument(
  { markdown, title: 'Harris Luxury Realty', url: 'https://harrisluxuryrealty.com' },
  { chunkSize: 500, chunkOverlap: 80 },
);

console.warn(`=== CHUNKS (${chunks.length}) ===`);
for (const chunk of chunks) {
  console.warn(
    `- #${chunk.chunkIndex} words=${chunk.wordCount} chars=${chunk.charCount} ` +
      `tokens≈${chunk.tokenEstimate} hash=${chunk.contentHash.slice(0, 12)} ` +
      `headings=[${chunk.metadata.headings.join(' > ')}]`,
  );
}

const provider = createEmbeddingProvider({ apiKey: null });
const service = new EmbeddingService(provider, { batchSize: 4, concurrency: 2 });
const vectors = await service.embed(chunks.map((chunk) => chunk.text));

const magnitude = (vector: number[]): number =>
  Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));

console.warn(`\n=== EMBEDDINGS ===`);
console.warn(`provider: ${provider.name}  dimensions: ${provider.dimensions}`);
console.warn(`vectors:  ${vectors.length}  (one per chunk)`);
console.warn(`each vector length: ${vectors[0]?.length}`);
console.warn(`L2 norm of first vector: ${magnitude(vectors[0] ?? []).toFixed(4)} (≈1.0 = normalized)`);
console.warn(`first 5 dims of vector 0: [${(vectors[0] ?? []).slice(0, 5).map((v) => v.toFixed(3)).join(', ')}]`);
