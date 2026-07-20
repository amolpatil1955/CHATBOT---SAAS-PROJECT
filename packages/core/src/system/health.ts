import { prisma } from '@chatbot-pro/database';

/**
 * System health checks for liveness/readiness probes.
 *
 * The delivery layer (dashboard `/api/health`) calls these instead of touching
 * the database directly, keeping infra access inside the application layer.
 * Each dependency check is bounded by a timeout so a probe never hangs.
 */

export type CheckStatus = 'ok' | 'degraded' | 'down' | 'skipped';

export interface DependencyCheck {
  /** Machine name of the dependency (e.g. `database`, `redis`). */
  name: string;
  status: CheckStatus;
  /** Round-trip latency of the probe, when it ran. */
  latencyMs?: number;
  /** Human-readable detail, populated on failure. */
  detail?: string;
  /** Whether a failure of this dependency should fail readiness. */
  critical: boolean;
}

export interface ReadinessReport {
  /** True when every critical dependency is healthy. */
  ready: boolean;
  checks: DependencyCheck[];
}

/** Race a promise against a timeout so a hung dependency can't stall the probe. */
async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Ping the primary database with a trivial query. Critical dependency. */
export async function checkDatabase(timeoutMs = 2_000): Promise<DependencyCheck> {
  const start = Date.now();
  try {
    await withTimeout(prisma.$queryRawUnsafe('SELECT 1'), timeoutMs, 'database');
    return { name: 'database', status: 'ok', latencyMs: Date.now() - start, critical: true };
  } catch (error) {
    return {
      name: 'database',
      status: 'down',
      latencyMs: Date.now() - start,
      detail: error instanceof Error ? error.message : String(error),
      critical: true,
    };
  }
}

/**
 * Report whether the LLM provider is configured. This is a cheap config check,
 * not a live ping (a live call would cost tokens on every probe), so it is
 * non-critical — the app can serve cached/grounded responses while degraded.
 */
export function checkLlmConfigured(): DependencyCheck {
  // Groq is the primary provider; Anthropic/OpenAI are optional extras.
  const configured = Boolean(
    process.env.GROQ_API_KEY || process.env.ANTHROPIC_API_KEY || process.env.OPENAI_API_KEY,
  );
  return {
    name: 'llm',
    status: configured ? 'ok' : 'degraded',
    ...(configured ? {} : { detail: 'No LLM provider key set (GROQ_API_KEY recommended)' }),
    critical: false,
  };
}

/**
 * Report cache/queue backing store status. Redis is optional in this
 * deployment (in-process fallbacks exist), so it is reported as configured or
 * skipped rather than pinged, and never fails readiness.
 */
export function checkCacheBackend(): DependencyCheck {
  const configured = Boolean(process.env.REDIS_URL);
  return {
    name: 'cache',
    status: configured ? 'ok' : 'skipped',
    detail: configured ? 'redis configured' : 'using in-process cache/queue',
    critical: false,
  };
}

/**
 * Report object-storage configuration (uploads/PDFs land in S3/MinIO). A
 * cheap config check rather than a live PUT/GET; non-critical because the app
 * serves chat/knowledge without new uploads while storage is unavailable.
 */
export function checkStorageConfigured(): DependencyCheck {
  const configured = Boolean(process.env.S3_ENDPOINT && process.env.S3_BUCKET);
  return {
    name: 'storage',
    status: configured ? 'ok' : 'degraded',
    ...(configured ? {} : { detail: 'S3_ENDPOINT/S3_BUCKET not configured' }),
    critical: false,
  };
}

/**
 * Full readiness report: run all dependency checks and derive an aggregate
 * `ready` flag from the critical ones. Never throws.
 */
export async function checkReadiness(): Promise<ReadinessReport> {
  const checks: DependencyCheck[] = [
    await checkDatabase(),
    checkLlmConfigured(),
    checkCacheBackend(),
    checkStorageConfigured(),
  ];
  const ready = checks.every((check) => !check.critical || check.status === 'ok');
  return { ready, checks };
}
