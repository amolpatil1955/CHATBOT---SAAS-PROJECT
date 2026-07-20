/**
 * Minimal structured logger.
 *
 * Emits one JSON object per line (level, time, msg, plus bound + call-site
 * fields) so logs are greppable and machine-parseable in any environment.
 * Dependency-free and injectable — pass a custom `write` sink in tests.
 */

export type LogLevel = 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal';

export type LogFields = Record<string, unknown>;

const LEVEL_WEIGHT: Record<LogLevel, number> = {
  trace: 5,
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  fatal: 50,
};

export interface Logger {
  trace(message: string, fields?: LogFields): void;
  debug(message: string, fields?: LogFields): void;
  info(message: string, fields?: LogFields): void;
  warn(message: string, fields?: LogFields): void;
  error(message: string, fields?: LogFields): void;
  fatal(message: string, fields?: LogFields): void;
  /** Derive a child logger that always includes `bindings`. */
  child(bindings: LogFields): Logger;
}

export interface LoggerOptions {
  /** Minimum level to emit. Defaults to `info`. */
  level?: LogLevel;
  /** Fields merged into every line (e.g. `{ service: 'firecrawl' }`). */
  bindings?: LogFields;
  /** Where finished lines go. Defaults to the matching `console` method. */
  write?: (level: LogLevel, line: string) => void;
}

function defaultWrite(level: LogLevel, line: string): void {
  /* eslint-disable no-console -- this IS the logger's console sink */
  const sink =
    level === 'error' || level === 'fatal'
      ? console.error
      : level === 'warn'
        ? console.warn
        : console.log;
  /* eslint-enable no-console */
  sink(line);
}

/** Serialize an Error into a plain, JSON-friendly shape. */
function serializeError(value: unknown): unknown {
  if (value instanceof Error) {
    return { name: value.name, message: value.message, stack: value.stack };
  }
  return value;
}

/**
 * Field names whose values must never be logged in cleartext. Matched as a
 * case-insensitive substring so `apiKey`, `X-API-KEY`, `accessToken`, etc. all
 * hit. Defense-in-depth against a caller accidentally passing a secret/PII.
 */
const REDACT_KEY_PATTERN =
  /(pass(word|phrase)?|secret|token|authorization|api[-_]?key|cookie|credential|private[-_]?key|session|ssn|credit[-_]?card|card[-_]?number|cvv)/i;
const REDACTED = '[redacted]';
const MAX_REDACT_DEPTH = 4;

function redactValue(key: string, value: unknown, depth: number): unknown {
  if (REDACT_KEY_PATTERN.test(key)) return REDACTED;
  if (value instanceof Error) return serializeError(value);
  if (depth >= MAX_REDACT_DEPTH) return value;
  if (Array.isArray(value)) return value.map((item) => redactValue('', item, depth + 1));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = redactValue(k, v, depth + 1);
    }
    return out;
  }
  return value;
}

function serializeFields(fields: LogFields): LogFields {
  const out: LogFields = {};
  for (const [key, value] of Object.entries(fields)) {
    out[key] = redactValue(key, value, 0);
  }
  return out;
}

export function createLogger(options: LoggerOptions = {}): Logger {
  const level = options.level ?? 'info';
  const threshold = LEVEL_WEIGHT[level];
  const bindings = options.bindings ?? {};
  const write = options.write ?? defaultWrite;

  function log(entryLevel: LogLevel, message: string, fields?: LogFields): void {
    if (LEVEL_WEIGHT[entryLevel] < threshold) return;
    const record: LogFields = {
      level: entryLevel,
      time: new Date().toISOString(),
      msg: message,
      ...bindings,
      ...(fields ? serializeFields(fields) : {}),
    };
    write(entryLevel, JSON.stringify(record));
  }

  return {
    trace: (message, fields) => log('trace', message, fields),
    debug: (message, fields) => log('debug', message, fields),
    info: (message, fields) => log('info', message, fields),
    warn: (message, fields) => log('warn', message, fields),
    error: (message, fields) => log('error', message, fields),
    fatal: (message, fields) => log('fatal', message, fields),
    child: (childBindings) =>
      createLogger({ level, bindings: { ...bindings, ...childBindings }, write }),
  };
}

/** A logger that discards everything — handy as a default in libraries/tests. */
export const noopLogger: Logger = {
  trace: () => {},
  debug: () => {},
  info: () => {},
  warn: () => {},
  error: () => {},
  fatal: () => {},
  child: () => noopLogger,
};
