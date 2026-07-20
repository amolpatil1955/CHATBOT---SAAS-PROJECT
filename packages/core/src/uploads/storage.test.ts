import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { LocalFileStorage } from './storage';

let dir: string;
let storage: LocalFileStorage;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'cbp-storage-'));
  storage = new LocalFileStorage(dir);
});

afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('LocalFileStorage', () => {
  it('saves, reads back, and removes files', async () => {
    const bytes = new Uint8Array([1, 2, 3, 4]);
    await storage.save('store1/doc.pdf', bytes);
    const read = await storage.read('store1/doc.pdf');
    expect(Array.from(read)).toEqual([1, 2, 3, 4]);
    await storage.remove('store1/doc.pdf');
    await expect(storage.read('store1/doc.pdf')).rejects.toThrow();
  });

  it('rejects path-traversal keys', async () => {
    await expect(storage.save('../escape.pdf', new Uint8Array([0]))).rejects.toThrow(
      'Invalid storage key',
    );
  });
});
