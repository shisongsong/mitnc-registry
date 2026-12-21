import type { RegistryFile } from './registry';

export interface SnapshotFile {
  body: string;
  contentType: string;
}

/**
 * Storage contract used by the web app and checker. Implemented by the Node
 * file-backed RegistryStore and by the Cloudflare R2-backed R2RegistryStore.
 */
export interface RegistryStoreLike {
  load(): Promise<RegistryFile>;
  update<T>(fn: (reg: RegistryFile) => T | Promise<T>): Promise<T>;
  readSnapshot(file: string): Promise<SnapshotFile | null>;
}
