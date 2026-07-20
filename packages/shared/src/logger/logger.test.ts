import { describe, expect, it } from 'vitest';

import { createLogger, type LogLevel } from './index';

/** Capture emitted log lines as parsed objects for assertions. */
function capturingLogger(level: LogLevel = 'trace') {
  const lines: Array<Record<string, unknown>> = [];
  const logger = createLogger({
    level,
    write: (_lvl, line) => lines.push(JSON.parse(line) as Record<string, unknown>),
  });
  return { logger, lines };
}

describe('logger', () => {
  it('emits one JSON object per line with level/time/msg', () => {
    const { logger, lines } = capturingLogger();
    logger.info('hello', { foo: 'bar' });
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ level: 'info', msg: 'hello', foo: 'bar' });
    expect(typeof lines[0]!.time).toBe('string');
  });

  it('drops entries below the configured level', () => {
    const { logger, lines } = capturingLogger('warn');
    logger.info('skipped');
    logger.debug('skipped');
    logger.warn('kept');
    expect(lines.map((l) => l.msg)).toEqual(['kept']);
  });

  it('supports the full trace..fatal range', () => {
    const { logger, lines } = capturingLogger('trace');
    logger.trace('t');
    logger.fatal('f');
    expect(lines.map((l) => l.level)).toEqual(['trace', 'fatal']);
  });

  it('redacts secret/PII-looking field names (nested + arrays)', () => {
    const { logger, lines } = capturingLogger();
    logger.info('req', {
      password: 'hunter2',
      apiKey: 'cbp_sk_live_abc',
      authorization: 'Bearer xyz',
      nested: { sessionToken: 'zzz', safe: 'ok' },
      items: [{ creditCardNumber: '4111111111111111' }],
      keep: 'visible',
    });
    const rec = lines[0]!;
    expect(rec.password).toBe('[redacted]');
    expect(rec.apiKey).toBe('[redacted]');
    expect(rec.authorization).toBe('[redacted]');
    expect((rec.nested as Record<string, unknown>).sessionToken).toBe('[redacted]');
    expect((rec.nested as Record<string, unknown>).safe).toBe('ok');
    expect((rec.items as Array<Record<string, unknown>>)[0]!.creditCardNumber).toBe('[redacted]');
    expect(rec.keep).toBe('visible');
  });

  it('serializes Error values into name/message/stack', () => {
    const { logger, lines } = capturingLogger();
    logger.error('boom', { error: new Error('kaboom') });
    const err = lines[0]!.error as Record<string, unknown>;
    expect(err.name).toBe('Error');
    expect(err.message).toBe('kaboom');
    expect(typeof err.stack).toBe('string');
  });

  it('child loggers merge bound fields', () => {
    const { logger, lines } = capturingLogger();
    logger.child({ requestId: 'r1' }).info('scoped');
    expect(lines[0]).toMatchObject({ requestId: 'r1', msg: 'scoped' });
  });
});
