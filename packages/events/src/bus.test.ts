import { describe, expect, it } from 'vitest';

import { createEventBus } from './bus';

const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

describe('EventBus', () => {
  it('delivers typed events to type + wildcard subscribers', async () => {
    const bus = createEventBus();
    const received: string[] = [];
    bus.on('document.chunked', (event) => {
      received.push(`chunked:${event.chunkCount}`);
    });
    bus.onAny((event) => {
      received.push(`any:${event.type}`);
    });

    bus.emit('document.chunked', { storeId: 's1', documentId: 'd1', chunkCount: 3 });
    await tick();

    expect(received).toContain('chunked:3');
    expect(received).toContain('any:document.chunked');
  });

  it('stamps an ISO timestamp on the event', async () => {
    const bus = createEventBus();
    let at = '';
    bus.on('document.embedded', (event) => {
      at = event.at;
    });
    bus.emit('document.embedded', { storeId: 's', documentId: 'd', vectorCount: 5 });
    await tick();
    expect(at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('isolates a throwing handler from the others', async () => {
    const bus = createEventBus();
    let reached = false;
    bus.on('document.deleted', () => {
      throw new Error('handler failure');
    });
    bus.on('document.deleted', () => {
      reached = true;
    });

    bus.emit('document.deleted', { storeId: 's', documentId: 'd' });
    await tick();
    expect(reached).toBe(true);
  });

  it('unsubscribes cleanly', async () => {
    const bus = createEventBus();
    let count = 0;
    const off = bus.on('document.updated', () => {
      count += 1;
    });
    off();
    bus.emit('document.updated', { storeId: 's', documentId: 'd' });
    await tick();
    expect(count).toBe(0);
  });
});
