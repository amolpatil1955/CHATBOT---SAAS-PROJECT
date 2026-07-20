/**
 * Website ingestion use-case: fetch a site with Firecrawl, persist each page as
 * a Document, run the chunk + embed pipeline, and expose live progress for the
 * real-time UI. Apps call these; they never touch Firecrawl or the DB directly.
 */
export {
  startWebsiteIngestion,
  getWebsiteSourceStatus,
  getWebsiteKnowledge,
  listWebsiteSources,
  deleteWebsiteSource,
  reindexWebsiteSource,
  normalizeUrl,
} from './service';
export { SECTION_LABELS, organizeSiteKnowledge, extractPageMedia } from './organize';
export type { SiteKnowledge, SectionKey, ProductInfo, PageMedia, SocialLink } from './organize';
export type {
  StartWebsiteInput,
  WebsiteSourceView,
  WebsiteSourceSummary,
  WebsitePageView,
  WebsitePhase,
  WebsitePageStatus,
} from './types';
