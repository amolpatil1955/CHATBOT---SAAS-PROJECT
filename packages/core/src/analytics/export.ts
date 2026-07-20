import type { AnalyticsOverview } from './service';

/** Render the analytics time series as CSV (date, conversations, messages, tokens, cost). */
export function analyticsToCsv(overview: AnalyticsOverview): string {
  const header = 'date,conversations,messages,tokens,cost_usd';
  const rows = overview.series.conversations.map((point, index) =>
    [
      point.date,
      point.value,
      overview.series.messages[index]?.value ?? 0,
      overview.series.tokens[index]?.value ?? 0,
      overview.series.costUsd[index]?.value ?? 0,
    ].join(','),
  );
  return [header, ...rows].join('\n');
}
