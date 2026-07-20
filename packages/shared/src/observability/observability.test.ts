import { describe, expect, it } from 'vitest';

import {
  captureError,
  incrementMetric,
  metricsSnapshot,
  newRequestId,
  observeHistogram,
  renderPrometheus,
  setGauge,
  timeAsync,
} from './index';

describe('metrics', () => {
  it('accumulates counters and records gauges', () => {
    incrementMetric('test_counter', 3);
    incrementMetric('test_counter');
    setGauge('test_gauge', 42);
    const snapshot = metricsSnapshot();
    expect(snapshot.counters.test_counter).toBe(4);
    expect(snapshot.gauges.test_gauge).toBe(42);
    expect(snapshot.uptimeMs).toBeGreaterThanOrEqual(0);
  });

  it('folds labels into the metric key', () => {
    incrementMetric('labelled_total', 1, { route: 'chat', status: 200 });
    incrementMetric('labelled_total', 2, { route: 'chat', status: 200 });
    const snapshot = metricsSnapshot();
    expect(snapshot.counters['labelled_total{route="chat",status="200"}']).toBe(3);
  });

  it('records histogram observations with buckets, sum, and count', () => {
    observeHistogram('op_duration_ms', 7);
    observeHistogram('op_duration_ms', 300);
    const hist = metricsSnapshot().histograms.op_duration_ms;
    expect(hist?.count).toBe(2);
    expect(hist?.sum).toBe(307);
    // The 10ms bucket counts only the 7ms observation.
    expect(hist?.buckets['10']).toBe(1);
    expect(renderPrometheus()).toContain('op_duration_ms_bucket{le="+Inf"} 2');
  });

  it('timeAsync observes duration even when the fn throws', async () => {
    await expect(
      timeAsync('timed_op_ms', async () => Promise.reject(new Error('x'))),
    ).rejects.toThrow('x');
    expect(metricsSnapshot().histograms.timed_op_ms?.count).toBe(1);
  });

  it('renders Prometheus text', () => {
    incrementMetric('prom_counter', 5);
    expect(renderPrometheus()).toContain('prom_counter 5');
    expect(renderPrometheus()).toContain('process_uptime_seconds');
  });
});

describe('tracing + errors', () => {
  it('generates distinct request ids', () => {
    expect(newRequestId()).not.toBe(newRequestId());
  });

  it('captureError never throws', () => {
    expect(() => captureError(new Error('boom'), { route: 'test' })).not.toThrow();
    expect(metricsSnapshot().counters.errors_total).toBeGreaterThanOrEqual(1);
  });
});
