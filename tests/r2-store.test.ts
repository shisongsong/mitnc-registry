import { describe, expect, it } from 'vitest';
import { R2RegistryStore, type R2BucketLike, type R2PutOptions } from '../src/lib/r2-store';
import { emptyRegistry, recordRepoScan, type RegistryFile, type RepoScanResult } from '../src/lib/registry';

const NOW = '2026-12-21T10:00:00.000Z';

interface StoredObject {
  body: string | Uint8Array;
  etag: string;
}

class FakeR2 implements R2BucketLike {
  objects = new Map<string, StoredObject>();
  private counter = 0;

  async get(key: string) {
    const object = this.objects.get(key);
    if (!object) return null;
    const body = object.body;
    return {
      etag: object.etag,
      async text() {
        return typeof body === 'string' ? body : new TextDecoder().decode(body);
      },
      async arrayBuffer() {
        if (typeof body === 'string') return new TextEncoder().encode(body).buffer as ArrayBuffer;
        return body.slice().buffer as ArrayBuffer;
      },
    };
  }

  async put(key: string, value: string | ArrayBuffer | Uint8Array, options?: R2PutOptions) {
    const current = this.objects.get(key);
    const onlyIf = options?.onlyIf;
    if (onlyIf?.etagMatches !== undefined && (!current || current.etag !== onlyIf.etagMatches)) return null;
    if (onlyIf?.etagDoesNotMatch === '*' && current) return null;
    const body = typeof value === 'string' ? value : value instanceof Uint8Array ? value.slice() : new Uint8Array(value);
    const etag = `e${++this.counter}`;
    this.objects.set(key, { body, etag });
    return { etag };
  }
}

function claimedRepoScan(id: string, login: string): RepoScanResult {
  const [, owner, name] = id.split('/');
  return {
    ok: true,
    id,
    facts: {
      owner: owner!,
      name: name!,
      default_branch: 'main',
      description: null,
      stars: 1,
      homepage: null,
      archived: false,
      fork: false,
      parent: null,
      license_kind: 'mitnc',
      license_spdx: null,
      license_path: 'LICENSE',
      mitnc_status: 'exact',
      mitnc_hash: 'h',
      mitnc_features: [],
      claim: { login, commit: 'abc123', committed_at: '2026-12-20T00:00:00Z', permission: 'admin', method: 'commit' },
      claim_note: null,
    },
  };
}

describe('R2RegistryStore', () => {
  it('starts from an empty registry when the object is missing', async () => {
    const store = new R2RegistryStore(new FakeR2(), { now: () => new Date(NOW) });
    expect(await store.load()).toEqual(emptyRegistry(NOW));
  });

  it('creates the object on first update and serves cached reads', async () => {
    const bucket = new FakeR2();
    let reads = 0;
    const counted: R2BucketLike = {
      get: async (key) => {
        reads += 1;
        return bucket.get(key);
      },
      put: (key, value, options) => bucket.put(key, value, options),
    };
    const store = new R2RegistryStore(counted, { now: () => new Date(NOW) });
    await store.update((reg) => {
      recordRepoScan(reg, claimedRepoScan('github.com/foo/bar', 'alice'), NOW);
    });
    expect(bucket.objects.has('registry.json')).toBe(true);
    const reg = await store.load();
    expect(reg.entries).toHaveLength(1);
    expect(reg.entries[0]).toMatchObject({ id: 'github.com/foo/bar', listing: 'claimed', number: 1 });
    const readsAfterUpdate = reads;
    await store.load();
    await store.load();
    expect(reads).toBe(readsAfterUpdate); // served from the isolate cache
  });

  it('refreshes from R2 once the cache TTL expires or another store writes', async () => {
    const bucket = new FakeR2();
    const a = new R2RegistryStore(bucket, { cacheTtlMs: 0 });
    const b = new R2RegistryStore(bucket, { cacheTtlMs: 0 });
    await a.update((reg) => {
      recordRepoScan(reg, claimedRepoScan('github.com/foo/bar', 'alice'), NOW);
    });
    const reg = await b.load();
    expect(reg.entries[0]).toMatchObject({ id: 'github.com/foo/bar' });
  });

  it('retries on a lost optimistic update and keeps the concurrent writer', async () => {
    const bucket = new FakeR2();
    await bucket.put('registry.json', JSON.stringify(emptyRegistry(NOW)));
    let conflicts = 0;
    const racing: R2BucketLike = {
      get: (key) => bucket.get(key),
      put: async (key, value, options) => {
        if (conflicts === 0) {
          conflicts += 1;
          // Simulate another writer winning between our get and put.
          const other = emptyRegistry(NOW) as RegistryFile;
          recordRepoScan(other, claimedRepoScan('github.com/other/wins', 'carol'), NOW);
          await bucket.put('registry.json', JSON.stringify(other));
          await bucket.put(key, value, options); // would now fail etagMatches
          return null;
        }
        return bucket.put(key, value, options);
      },
    };
    const store = new R2RegistryStore(racing, { now: () => new Date(NOW) });
    let calls = 0;
    await store.update((reg) => {
      calls += 1;
      recordRepoScan(reg, claimedRepoScan('github.com/foo/bar', 'alice'), NOW);
    });
    expect(conflicts).toBe(1);
    expect(calls).toBe(2);
    const reg = await store.load();
    expect(reg.entries.map((e) => e.id).sort()).toEqual(['github.com/foo/bar', 'github.com/other/wins']);
    expect(reg.entries.map((e) => e.number).sort()).toEqual([1, 2]);
  });

  it('gives up after repeated conflicts', async () => {
    const bucket = new FakeR2();
    const alwaysConflict: R2BucketLike = { get: (key) => bucket.get(key), put: async () => null };
    const store = new R2RegistryStore(alwaysConflict, { maxAttempts: 3 });
    await expect(store.update(() => 1)).rejects.toThrow(/registry_update_conflict/);
  });

  it('stores and reads snapshots with a strict file name', async () => {
    const bucket = new FakeR2();
    const store = new R2RegistryStore(bucket, { now: () => new Date(NOW) });
    await store.putSnapshot('2026-12-21.json', '{"a":1}\n', 'c2ln');
    expect(await store.readSnapshot('2026-12-21.json')).toEqual({ body: '{"a":1}\n', contentType: 'application/json; charset=utf-8' });
    expect(await store.readSnapshot('2026-12-21.json.sig')).toEqual({ body: 'c2ln\n', contentType: 'text/plain; charset=utf-8' });
    expect(await store.readSnapshot('registry.json')).toBeNull();
    expect(await store.readSnapshot('../registry.json')).toBeNull();
    await expect(store.putSnapshot('../evil.json' as string, 'x')).rejects.toThrow(/bad_snapshot_name/);
  });

  it('stores and reads share-card PNGs', async () => {
    const bucket = new FakeR2();
    const store = new R2RegistryStore(bucket);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
    await store.putCardPng('github.com/foo/bar', png);
    expect(await store.getCardPng('github.com/foo/bar')).toEqual(png);
    expect(await store.getCardPng('missing')).toBeNull();
  });
});
