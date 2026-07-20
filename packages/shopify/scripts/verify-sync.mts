/**
 * Offline demonstration of the Shopify catalog source — no store, no DB. Streams
 * the fixture catalog and prints the knowledge-base documents each resource
 * becomes. Run ad-hoc:
 *
 *   pnpm --filter @chatbot-pro/shopify verify:sync
 */
import { FixtureCatalogSource } from '../src/sync/source';

const source = new FixtureCatalogSource();

const byType: Record<string, number> = {};
let total = 0;
let firstProduct = true;

console.warn('=== SHOPIFY CATALOG SYNC (offline fixture) ===\n');

for await (const resource of source.list()) {
  total += 1;
  byType[resource.type] = (byType[resource.type] ?? 0) + 1;
  console.warn(`• [${resource.type}] ${resource.title}  (${resource.externalId})`);

  if (resource.type === 'PRODUCT' && firstProduct) {
    firstProduct = false;
    console.warn('\n--- sample knowledge-base document ---');
    console.warn(resource.bodyMarkdown);
    console.warn('--------------------------------------\n');
  }
}

console.warn(`\n=== SUMMARY ===\n${total} resources: ${JSON.stringify(byType)}`);
console.warn('Each resource is upserted as a Document and auto-indexed by the RAG pipeline.');
