import { type z } from 'zod';

/**
 * Parse and validate an environment object against a Zod schema.
 *
 * Fails fast with a readable, grouped error listing every invalid/missing
 * variable — never a stack trace deep inside app code. Call this once at boot.
 *
 * @example
 *   export const env = validateEnv(serverEnvSchema, process.env);
 */
/**
 * Env vars set to an empty (or whitespace-only) string mean "unset" — drop them
 * so optional fields fall back to `undefined`/defaults instead of failing a
 * `.min(1)` check. This matches how `.env` files are written in practice.
 */
function normalizeSource(
  source: Record<string, string | undefined>,
): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(source)) {
    if (typeof value === 'string' && value.trim() === '') continue;
    out[key] = value;
  }
  return out;
}

export function validateEnv<T extends z.ZodTypeAny>(
  schema: T,
  source: Record<string, string | undefined> = process.env,
): z.infer<T> {
  const parsed = schema.safeParse(normalizeSource(source));

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  • ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');

    throw new EnvValidationError(
      `Invalid environment variables:\n${issues}\n\n` +
        `Check your .env file against .env.example.`,
    );
  }

  return parsed.data;
}

/**
 * Non-throwing validation — parse an environment object and return the issues
 * rather than raising. Use for health checks and config audits where you want to
 * report misconfiguration without crashing the process.
 */
export function checkEnv<T extends z.ZodTypeAny>(
  schema: T,
  source: Record<string, string | undefined> = process.env,
): { ok: boolean; issues: string[] } {
  const parsed = schema.safeParse(normalizeSource(source));
  if (parsed.success) return { ok: true, issues: [] };
  return {
    ok: false,
    issues: parsed.error.issues.map(
      (issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`,
    ),
  };
}

/** Thrown when environment validation fails at startup. */
export class EnvValidationError extends Error {
  override readonly name = 'EnvValidationError';

  constructor(message: string) {
    super(message);
    Object.setPrototypeOf(this, EnvValidationError.prototype);
  }
}
