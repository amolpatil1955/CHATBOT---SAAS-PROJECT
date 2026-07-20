/**
 * Analytics use-case: a production read-model aggregating conversations,
 * messages, tokens, cost, latency, resolution/answer quality, per-model usage,
 * top questions + cited documents/products, and knowledge coverage, with time
 * series + period-over-period deltas. Everything is computed from live data.
 */
export { getAnalyticsOverview } from './service';
export type {
  AnalyticsOverview,
  Granularity,
  TimePoint,
  ModelUsage,
  TopQuestion,
  DocumentRef,
  CoverageRow,
} from './service';
export { analyticsToCsv } from './export';
