import { describe, expect, it } from 'vitest';

import { analyticsToCsv } from './export';

import type { AnalyticsOverview } from './service';

function overview(): AnalyticsOverview {
  return {
    series: {
      conversations: [
        { date: '2026-07-01', value: 2 },
        { date: '2026-07-02', value: 3 },
      ],
      messages: [
        { date: '2026-07-01', value: 5 },
        { date: '2026-07-02', value: 8 },
      ],
      tokens: [
        { date: '2026-07-01', value: 100 },
        { date: '2026-07-02', value: 220 },
      ],
      costUsd: [
        { date: '2026-07-01', value: 0.01 },
        { date: '2026-07-02', value: 0.02 },
      ],
    },
  } as unknown as AnalyticsOverview;
}

describe('analyticsToCsv', () => {
  it('produces a header + one row per bucket', () => {
    const csv = analyticsToCsv(overview()).split('\n');
    expect(csv[0]).toBe('date,conversations,messages,tokens,cost_usd');
    expect(csv[1]).toBe('2026-07-01,2,5,100,0.01');
    expect(csv[2]).toBe('2026-07-02,3,8,220,0.02');
    expect(csv).toHaveLength(3);
  });
});
