import { describe, expect, it } from 'vitest';

import { createJobQueue } from './queue';

function waitFor(predicate: () => boolean, timeoutMs = 3000): Promise<void> {
  return new Promise((resolve, reject) => {
    const interval = setInterval(() => {
      if (predicate()) {
        clearInterval(interval);
        resolve();
      }
    }, 10);
    setTimeout(() => {
      clearInterval(interval);
      reject(new Error('waitFor timed out'));
    }, timeoutMs);
  });
}

describe('JobQueue', () => {
  it('runs a job to completion and reports progress', async () => {
    const queue = createJobQueue();
    let seenProgress = 0;
    queue.register<{ n: number }>('noop', async (_payload, context) => {
      context.reportProgress(0.5, 'halfway');
      seenProgress = 0.5;
    });

    const id = queue.enqueue('noop', { n: 1 });
    await waitFor(() => queue.get(id)?.state === 'completed');

    expect(seenProgress).toBe(0.5);
    expect(queue.get(id)?.progress).toBe(1);
  });

  it('retries a failing job up to maxAttempts, then fails', async () => {
    const queue = createJobQueue({ maxAttempts: 3, backoffBaseMs: 1 });
    let attempts = 0;
    queue.register('boom', async () => {
      attempts += 1;
      throw new Error('kaboom');
    });

    const id = queue.enqueue('boom', {});
    await waitFor(() => queue.get(id)?.state === 'failed');

    expect(attempts).toBe(3);
    expect(queue.get(id)?.error).toContain('kaboom');
  });

  it('honors the concurrency limit', async () => {
    const queue = createJobQueue({ concurrency: 2 });
    let active = 0;
    let peak = 0;
    queue.register('slow', async () => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 25));
      active -= 1;
    });

    const ids = Array.from({ length: 5 }, () => queue.enqueue('slow', {}));
    await waitFor(() => ids.every((id) => queue.get(id)?.state === 'completed'));
    expect(peak).toBeLessThanOrEqual(2);
  });
});
