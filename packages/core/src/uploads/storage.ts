import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

/**
 * File storage backend. `LocalFileStorage` writes to disk (dev/self-hosted);
 * swap in an S3/GCS implementation for production by pointing
 * {@link getFileStorage} at it — nothing else changes.
 */
export interface FileStorage {
  readonly name: string;
  save(key: string, bytes: Uint8Array): Promise<void>;
  read(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
}

export class LocalFileStorage implements FileStorage {
  readonly name = 'local';

  constructor(private readonly baseDir: string) {}

  private resolveKey(key: string): string {
    const base = resolve(this.baseDir);
    const target = resolve(base, key.replace(/^[/\\]+/, ''));
    if (target !== base && !target.startsWith(`${base}/`) && !target.startsWith(`${base}\\`)) {
      throw new Error('Invalid storage key.');
    }
    return target;
  }

  async save(key: string, bytes: Uint8Array): Promise<void> {
    const path = this.resolveKey(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, bytes);
  }

  async read(key: string): Promise<Buffer> {
    return readFile(this.resolveKey(key));
  }

  async remove(key: string): Promise<void> {
    await rm(this.resolveKey(key), { force: true });
  }
}

const globalForStorage = globalThis as unknown as { __fileStorage?: FileStorage };

/** The configured file storage (local disk under `UPLOAD_DIR`, cached). */
export function getFileStorage(): FileStorage {
  if (!globalForStorage.__fileStorage) {
    const baseDir = process.env.UPLOAD_DIR ?? join(process.cwd(), '.uploads');
    globalForStorage.__fileStorage = new LocalFileStorage(baseDir);
  }
  return globalForStorage.__fileStorage;
}
