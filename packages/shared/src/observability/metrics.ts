/**
 * Minimal in-process metrics registry (counters, gauges, histograms). Cached on
 * `globalThis` so it survives hot-reloads. Exposed via the dashboard
 * `/api/metrics` endpoint as JSON or Prometheus text. Swap for a real backend
 * (StatsD/OpenTelemetry) behind the same API in production.
 *
 * Labels are supported by folding them into the metric key as
 * `name{k="v",...}` (Prometheus convention), so a single flat map still backs
 * every dimensioned series.
 */

/** Default latency buckets in milliseconds (p50…p99 friendly for web + LLM calls). */
const DEFAULT_BUCKETS_MS = [5, 10, 25, 50, 100, 250, 500, 1_000, 2_500, 5_000, 10_000];

export type MetricLabels = Record<string, string | number | boolean>;

interface Histogram {
  /** Cumulative counts per upper-bound bucket, aligned to `bounds`. */
  counts: number[];
  bounds: number[];
  sum: number;
  count: number;
}

interface MetricsStore {
  counters: Map<string, number>;
  gauges: Map<string, number>;
  histograms: Map<string, Histogram>;
  startedAt: number;
}

const globalForMetrics = globalThis as unknown as { __cbpMetrics?: MetricsStore };

function store(): MetricsStore {
  if (!globalForMetrics.__cbpMetrics) {
    globalForMetrics.__cbpMetrics = {
      counters: new Map(),
      gauges: new Map(),
      histograms: new Map(),
      startedAt: Date.now(),
    };
  }
  return globalForMetrics.__cbpMetrics;
}

/** Escape and serialize labels into the Prometheus `name{k="v"}` key form. */
function keyFor(name: string, labels?: MetricLabels): string {
  if (!labels) return name;
  const entries = Object.entries(labels);
  if (entries.length === 0) return name;
  const rendered = entries
    .sort(([a], [b]) => a.localeCompare(b))
    .map(
      ([k, v]) =>
        `${k}="${String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`,
    )
    .join(',');
  return `${name}{${rendered}}`;
}

export function incrementMetric(name: string, by = 1, labels?: MetricLabels): void {
  const metrics = store();
  const key = keyFor(name, labels);
  metrics.counters.set(key, (metrics.counters.get(key) ?? 0) + by);
}

export function setGauge(name: string, value: number, labels?: MetricLabels): void {
  store().gauges.set(keyFor(name, labels), value);
}

/** Record a single observation (e.g. a request duration in ms) into a histogram. */
export function observeHistogram(
  name: string,
  value: number,
  labels?: MetricLabels,
  bounds: number[] = DEFAULT_BUCKETS_MS,
): void {
  const metrics = store();
  const key = keyFor(name, labels);
  let hist = metrics.histograms.get(key);
  if (!hist) {
    hist = { counts: new Array(bounds.length).fill(0), bounds, sum: 0, count: 0 };
    metrics.histograms.set(key, hist);
  }
  hist.sum += value;
  hist.count += 1;
  for (let i = 0; i < hist.bounds.length; i += 1) {
    if (value <= hist.bounds[i]!) hist.counts[i] = (hist.counts[i] ?? 0) + 1;
  }
}

/**
 * Time an async operation and record its duration (ms) as a histogram
 * observation, whether it resolves or throws.
 */
export async function timeAsync<T>(
  name: string,
  fn: () => Promise<T>,
  labels?: MetricLabels,
): Promise<T> {
  const start = Date.now();
  try {
    return await fn();
  } finally {
    observeHistogram(name, Date.now() - start, labels);
  }
}

export interface HistogramSnapshot {
  buckets: Record<string, number>;
  sum: number;
  count: number;
}

export interface MetricsSnapshot {
  uptimeMs: number;
  counters: Record<string, number>;
  gauges: Record<string, number>;
  histograms: Record<string, HistogramSnapshot>;
}

export function metricsSnapshot(): MetricsSnapshot {
  const metrics = store();
  const histograms: Record<string, HistogramSnapshot> = {};
  for (const [name, hist] of metrics.histograms) {
    const buckets: Record<string, number> = {};
    hist.bounds.forEach((bound, i) => {
      buckets[String(bound)] = hist.counts[i] ?? 0;
    });
    histograms[name] = { buckets, sum: hist.sum, count: hist.count };
  }
  return {
    uptimeMs: Date.now() - metrics.startedAt,
    counters: Object.fromEntries(metrics.counters),
    gauges: Object.fromEntries(metrics.gauges),
    histograms,
  };
}

/** Split a folded `name{labels}` key back into its base name and label block. */
function splitKey(key: string): { base: string; labels: string } {
  const brace = key.indexOf('{');
  if (brace === -1) return { base: key, labels: '' };
  return { base: key.slice(0, brace), labels: key.slice(brace) };
}

/** Insert an extra label into an existing (possibly labelled) key. */
function withLabel(labels: string, extra: string): string {
  if (!labels) return `{${extra}}`;
  return `${labels.slice(0, -1)},${extra}}`;
}

/** Render the current metrics in Prometheus text exposition format. */
export function renderPrometheus(): string {
  const metrics = store();
  const lines: string[] = [];
  const typed = new Set<string>();

  const declare = (base: string, type: string): void => {
    if (typed.has(base)) return;
    typed.add(base);
    lines.push(`# TYPE ${base} ${type}`);
  };

  for (const [key, value] of metrics.counters) {
    declare(splitKey(key).base, 'counter');
    lines.push(`${key} ${value}`);
  }
  for (const [key, value] of metrics.gauges) {
    declare(splitKey(key).base, 'gauge');
    lines.push(`${key} ${value}`);
  }
  for (const [key, hist] of metrics.histograms) {
    const { base, labels } = splitKey(key);
    declare(base, 'histogram');
    hist.bounds.forEach((bound, i) => {
      lines.push(`${base}_bucket${withLabel(labels, `le="${bound}"`)} ${hist.counts[i] ?? 0}`);
    });
    lines.push(`${base}_bucket${withLabel(labels, `le="+Inf"`)} ${hist.count}`);
    lines.push(`${base}_sum${labels} ${hist.sum}`);
    lines.push(`${base}_count${labels} ${hist.count}`);
  }

  lines.push(
    '# TYPE process_uptime_seconds gauge',
    `process_uptime_seconds ${(Date.now() - metrics.startedAt) / 1000}`,
  );
  return `${lines.join('\n')}\n`;
}
