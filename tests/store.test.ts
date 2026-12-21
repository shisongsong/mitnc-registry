import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { RegistryStore, generateSigningKeypair, verifySnapshot } from '../src/lib/store';
import { emptyRegistry } from '../src/lib/registry';

const dirs: string[] = [];

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'mitnc-store-'));
  dirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe('RegistryStore', () => {
  it('returns an empty registry when no file exists', async () => {
    const store = new RegistryStore({ dataDir: await tempDir(), now: () => new Date('2026-12-21T00:00:00Z') });
    const reg = await store.load();
    expect(reg).toEqual(emptyRegistry('2026-12-21T00:00:00.000Z'));
  });

  it('serializes concurrent updates and writes snapshots atomically', async () => {
    const dir = await tempDir();
    const store = new RegistryStore({ dataDir: dir, now: () => new Date('2026-12-21T10:00:00.000Z') });
    await Promise.all([
      store.update((reg) => {
        reg.entries.push({ id: 'github.com/a/one', kind: 'repo' } as never);
      }),
      store.update((reg) => {
        reg.entries.push({ id: 'github.com/a/two', kind: 'repo' } as never);
      }),
      store.update((reg) => {
        reg.entries.push({ id: 'example.com', kind: 'site' } as never);
      }),
    ]);
    const reg = await store.load();
    expect(reg.entries.map((e) => e.id).sort()).toEqual(['example.com', 'github.com/a/one', 'github.com/a/two']);
    expect(reg.updated_at).toBe('2026-12-21T10:00:00.000Z');
    const snap = await store.readSnapshot('2026-12-21.json');
    expect(snap?.contentType).toContain('application/json');
    expect(JSON.parse(snap!.body).entries).toHaveLength(3);
    expect(await store.readSnapshot('../registry.json')).toBeNull();
  });

  it('picks up external edits to registry.json', async () => {
    const dir = await tempDir();
    const store = new RegistryStore({ dataDir: dir });
    await store.update((reg) => {
      reg.entries.push({ id: 'github.com/a/one', kind: 'repo' } as never);
    });
    const path = join(dir, 'registry.json');
    const raw = JSON.parse(await readFile(path, 'utf8'));
    raw.entries[0].id = 'github.com/a/external';
    await new Promise((r) => setTimeout(r, 10));
    const { writeFile } = await import('node:fs/promises');
    await writeFile(path, JSON.stringify(raw), 'utf8');
    const reg = await store.load();
    expect(reg.entries[0]?.id).toBe('github.com/a/external');
  });


  it('serializes concurrent writers across two store instances with a file lock', async () => {
    const dir = await tempDir();
    const a = new RegistryStore({ dataDir: dir, now: () => new Date('2026-12-21T10:00:00.000Z') });
    const b = new RegistryStore({ dataDir: dir, now: () => new Date('2026-12-21T10:00:01.000Z') });
    await Promise.all([
      a.update((reg) => {
        reg.entries.push({ id: 'github.com/a/one', kind: 'repo' } as never);
      }),
      b.update((reg) => {
        reg.entries.push({ id: 'github.com/b/two', kind: 'repo' } as never);
      }),
    ]);
    const reg = await new RegistryStore({ dataDir: dir }).load();
    expect(reg.entries.map((e) => e.id).sort()).toEqual(['github.com/a/one', 'github.com/b/two']);
    expect(reg.entries).toHaveLength(2);
  });

  it('signs snapshots with Ed25519 and verifies them', async () => {
    const dir = await tempDir();
    const { privateKeyBase64, publicKeyPem } = generateSigningKeypair();
    const store = new RegistryStore({ dataDir: dir, signingKey: privateKeyBase64, now: () => new Date('2026-12-21T10:00:00.000Z') });
    await store.update((reg) => {
      reg.suppressed.push('github.com/x/y');
    });
    const snap = await store.readSnapshot('2026-12-21.json');
    const sig = await store.readSnapshot('2026-12-21.json.sig');
    expect(snap).not.toBeNull();
    expect(sig).not.toBeNull();
    expect(verifySnapshot(snap!.body, sig!.body, publicKeyPem)).toBe(true);
    expect(verifySnapshot(snap!.body + ' ', sig!.body, publicKeyPem)).toBe(false);
  });

  it('fails fast on an invalid signing key', async () => {
    expect(() => new RegistryStore({ dataDir: '/tmp/x', signingKey: 'not-a-key' })).toThrow();
  });
});
