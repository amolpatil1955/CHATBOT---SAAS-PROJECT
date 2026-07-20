/* Offline end-to-end proof of the website-ingestion building blocks:
 * Firecrawl fixture -> pages(markdown) -> chunker -> deterministic embeddings.
 * Run: pnpm --filter @chatbot-pro/core verify:website */
import { createEmbeddingProvider } from '@chatbot-pro/ai';
import { buildCrawlRequest, createFirecrawlClient } from '@chatbot-pro/firecrawl';
import { chunkDocument, cleanMarkdown } from '@chatbot-pro/rag';

const client = createFirecrawlClient({});
console.warn('Firecrawl engine mode:', client.mode);

const { id } = await client.startCrawl(
  buildCrawlRequest({ url: 'https://acme-demo.example', limit: 6 }),
);
let status = await client.getCrawlStatus(id);
let polls = 0;
while (status.status === 'scraping' && polls < 12) {
  status = await client.getCrawlStatus(id);
  polls += 1;
}
console.warn('Crawl status:', status.status, '| pages:', status.data.length, '| polls:', polls);

let totalChunks = 0;
let totalWords = 0;
for (const page of status.data) {
  const md = cleanMarkdown(page.markdown ?? '');
  const chunks = chunkDocument({
    markdown: md,
    title: page.metadata.title ?? null,
    url: page.metadata.sourceURL ?? null,
  });
  totalChunks += chunks.length;
  totalWords += chunks.reduce((sum, c) => sum + c.wordCount, 0);
  console.warn(`  ${page.metadata.sourceURL} -> ${chunks.length} chunk(s)`);
}

const embedder = createEmbeddingProvider({ provider: 'deterministic' });
const vectors = await embedder.embed(['returns policy', 'how long does shipping take']);
console.warn('Total chunks:', totalChunks, '| total words:', totalWords);
console.warn('Embedding provider:', embedder.name, '| dims:', vectors[0]?.length);
console.warn(
  'RESULT:',
  status.status === 'completed' && totalChunks > 0 && vectors[0]?.length === embedder.dimensions
    ? 'PASS'
    : 'FAIL',
);
