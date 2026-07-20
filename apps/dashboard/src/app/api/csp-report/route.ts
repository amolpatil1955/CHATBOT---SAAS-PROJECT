import { createLogger } from '@chatbot-pro/shared/logger';
import { incrementMetric } from '@chatbot-pro/shared/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const logger = createLogger({ bindings: { service: 'csp-report' } });

/**
 * Collector for Content-Security-Policy violation reports. Browsers POST here
 * (referenced by the `report-uri`/`report-to` directives in middleware) using
 * either the legacy `application/csp-report` or the modern Reporting API JSON.
 * We log a compact summary and count violations so a misconfigured policy — or
 * an actual injection attempt — is visible in metrics/logs. Always 204.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as unknown;
    const reports = Array.isArray(body) ? body : [body];

    for (const report of reports) {
      const record = report as Record<string, unknown>;
      // Legacy shape: { "csp-report": {...} }; Reporting API shape: { body: {...} }.
      const detail = (record['csp-report'] ?? record.body ?? record) as Record<string, unknown>;
      incrementMetric('csp_violations_total');
      logger.warn('csp violation', {
        blockedUri: detail['blocked-uri'] ?? detail.blockedURL,
        violatedDirective: detail['violated-directive'] ?? detail.effectiveDirective,
        documentUri: detail['document-uri'] ?? detail.documentURL,
      });
    }
  } catch {
    // Malformed/empty report bodies are ignored — never fail a browser beacon.
  }

  return new Response(null, { status: 204 });
}
