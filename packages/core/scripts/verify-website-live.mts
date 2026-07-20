/* Live end-to-end check: real Firecrawl + real Postgres.
 * Run: DATABASE_URL=... FIRECRAWL_API_KEY=... tsx scripts/verify-website-live.mts <url> */
import { getWebsiteSourceStatus, startWebsiteIngestion } from '../src/website/index';

const url = process.argv[2] ?? 'https://example.com';
const started = Date.now();

console.warn('Fetching:', url);
const { sourceId } = await startWebsiteIngestion({ url, maxPages: 3 });
console.warn('sourceId:', sourceId);

let last = '';
for (let i = 0; i < 180; i += 1) {
  const s = await getWebsiteSourceStatus(sourceId);
  if (!s) break;
  const line = `${s.status}/${s.phase} engine=${s.engine} pages=${s.pagesCrawled}/${s.pagesDiscovered} chunks=${s.chunkCount} vectors=${s.vectorCount} tokens=${s.tokenCount}`;
  if (line !== last) {
    console.warn(`  [${String(Math.round((Date.now() - started) / 1000)).padStart(3)}s] ${line}`);
    last = line;
  }
  if (s.done) {
    console.warn('\nTitle:', s.title, '| desc:', s.description?.slice(0, 60));
    console.warn('Pages:', s.pages.map((p) => `${p.url} (${p.wordCount}w)`).join('\n       '));
    if (s.error) console.warn('ERROR:', s.error);
    console.warn(
      '\nRESULT:',
      s.status === 'READY' && s.pagesCrawled > 0 && s.vectorCount > 0 ? 'PASS' : 'FAIL',
    );
    process.exit(0);
  }
  await new Promise((r) => setTimeout(r, 1000));
}
console.warn('RESULT: TIMEOUT');
process.exit(1);
