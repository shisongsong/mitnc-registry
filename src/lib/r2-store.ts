import { emptyRegistry, normalizeRegistry, type RegistryFile } from './registry';
import type { RegistryStoreLike, SnapshotFile } from './registry-store';

/** Minimal structural shape of a Workers R2 bucket binding. */
export interface R2ObjectLike {
  etag?: string;
  text(): Promise<string>;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export interface R2PutOptions {
  httpMetadata?: { contentType?: string };
  onlyIf?: { etagMatches?: string; etagDoesNotMatch?: string };
}

export interface R2BucketLike {
  get(key: string): Promise<R2ObjectLike | null>;
  put(key: string, value: string | ArrayBuffer | Uint8Array, options?: R2PutOptions): Promise<{ etag?: string } | null>;
  head?(key: string): Promise<{ etag?: string } | null>;
  delete?(key: string): Promise<void>;
}

const REGISTRY_KEY = 'registry.json';
const INDEX_KEY = 'index.json';
const DISCOVERY_KEY = 'discovery-state.json';
const SNAPSHOT_RE = /^\d{4}-\d{2}-\d{2}\.json(\.sig)?$/;

export interface R2StoreOptions {
  now?: () => Date;
  /** How long reads may be served from isolate memory before checking R2 again. */
  cacheTtlMs?: number;
  maxAttempts?: number;
}

/**
 * Registry storage on R2: one authoritative JSON object, updated with
 * conditional puts (optimistic concurrency via ETag) so concurrent live checks
 * and the scheduled sync cannot lose updates.
 */
export class R2RegistryStore implements RegistryStoreLike {
  private cache: { registry: RegistryFile; etag: string | undefined; at: number } | null = null;
  private now: () => Date;
  private readonly cacheTtlMs: number;
  private readonly maxAttempts: number;

  constructor(private bucket: R2BucketLike, opts: R2StoreOptions = {}) {
    this.now = opts.now ?? (() => new Date());
    this.cacheTtlMs = opts.cacheTtlMs ?? 15_000;
    this.maxAttempts = opts.maxAttempts ?? 8;
  }

  async load(): Promise<RegistryFile> {
    if (this.cache && Date.now() - this.cache.at < this.cacheTtlMs) return this.cache.registry;
    const object = await this.bucket.get(REGISTRY_KEY);
    if (!object) {
      const empty = emptyRegistry(this.now().toISOString());
      this.cache = { registry: empty, etag: undefined, at: Date.now() };
      return empty;
    }
    if (this.cache && object.etag && object.etag === this.cache.etag) {
      this.cache.at = Date.now();
      return this.cache.registry;
    }
    const registry = normalizeRegistry(JSON.parse(await object.text()));
    this.cache = { registry, etag: object.etag, at: Date.now() };
    return registry;
  }

  async update<T>(fn: (reg: RegistryFile) => T | Promise<T>): Promise<T> {
    for (let attempt = 0; attempt < this.maxAttempts; attempt++) {
      const object = await this.bucket.get(REGISTRY_KEY);
      let etag: string | undefined;
      let current: RegistryFile;
      if (object) {
        etag = object.etag;
        current = normalizeRegistry(JSON.parse(await object.text()));
      } else {
        current = emptyRegistry(this.now().toISOString());
      }
      const draft = structuredClone(current);
      const result = await fn(draft);
      draft.updated_at = this.now().toISOString();
      const json = JSON.stringify(draft, null, 2) + '\n';
      const put = await this.bucket.put(REGISTRY_KEY, json, {
        httpMetadata: { contentType: 'application/json; charset=utf-8' },
        onlyIf: etag ? { etagMatches: etag } : { etagDoesNotMatch: '*' },
      });
      if (put !== null) {
        this.cache = { registry: draft, etag: put.etag, at: Date.now() };
        return result;
      }
      await new Promise((resolve) => setTimeout(resolve, 20 + Math.random() * 60));
    }
    throw new Error('registry_update_conflict');
  }

  async readSnapshot(file: string): Promise<SnapshotFile | null> {
    if (!SNAPSHOT_RE.test(file)) return null;
    const object = await this.bucket.get(`snapshots/${file}`);
    if (!object) return null;
    return {
      body: await object.text(),
      contentType: file.endsWith('.sig') ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8',
    };
  }

  async putSnapshot(file: string, body: string, signature?: string): Promise<void> {
    if (!/^\d{4}-\d{2}-\d{2}\.json$/.test(file)) throw new Error('bad_snapshot_name');
    await this.bucket.put(`snapshots/${file}`, body, { httpMetadata: { contentType: 'application/json; charset=utf-8' } });
    if (signature) {
      await this.bucket.put(`snapshots/${file}.sig`, signature.trim() + '\n', {
        httpMetadata: { contentType: 'text/plain; charset=utf-8' },
      });
    }
  }

  async putCardPng(id: string, png: Uint8Array): Promise<void> {
    await this.bucket.put(`cards/${id}.png`, png, { httpMetadata: { contentType: 'image/png' } });
  }

  async getCardPng(id: string): Promise<Uint8Array | null> {
    const object = await this.bucket.get(`cards/${id}.png`);
    if (!object) return null;
    return new Uint8Array(await object.arrayBuffer());
  }

  /** Derived lightweight index powering /detected pagination and search. */
  async getIndexJson(): Promise<string | null> {
    const object = await this.bucket.get(INDEX_KEY);
    return object ? object.text() : null;
  }

  async putIndexJson(body: string): Promise<void> {
    await this.bucket.put(INDEX_KEY, body, { httpMetadata: { contentType: 'application/json; charset=utf-8' } });
  }

  /** Crawl frontier memory: candidates the scanner already rejected. */
  async getDiscoveryStateJson(): Promise<string | null> {
    const object = await this.bucket.get(DISCOVERY_KEY);
    return object ? object.text() : null;
  }

  async putDiscoveryStateJson(body: string): Promise<void> {
    await this.bucket.put(DISCOVERY_KEY, body, { httpMetadata: { contentType: 'application/json; charset=utf-8' } });
  }
}
