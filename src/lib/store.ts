import { createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify } from 'node:crypto';
import { mkdir, open, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { emptyRegistry, type RegistryFile } from './registry';

export interface RegistryStoreOptions {
  dataDir: string;
  /** Ed25519 private key: base64 PKCS#8 DER or PEM text. */
  signingKey?: string;
  now?: () => Date;
}

function loadPrivateKey(signingKey: string) {
  if (signingKey.includes('BEGIN')) {
    return createPrivateKey(signingKey.replace(/\\n/g, '\n'));
  }
  return createPrivateKey({ key: Buffer.from(signingKey.trim(), 'base64'), format: 'der', type: 'pkcs8' });
}

export function signSnapshot(json: string, signingKey: string): string {
  const key = loadPrivateKey(signingKey);
  return sign(null, Buffer.from(json, 'utf8'), key).toString('base64');
}

export function verifySnapshot(json: string, signatureB64: string, publicKeyPem: string): boolean {
  try {
    return verify(null, Buffer.from(json, 'utf8'), createPublicKey(publicKeyPem), Buffer.from(signatureB64.trim(), 'base64'));
  } catch {
    return false;
  }
}

export function generateSigningKeypair(): { privateKeyBase64: string; publicKeyPem: string } {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const privateDer = privateKey.export({ type: 'pkcs8', format: 'der' });
  return {
    privateKeyBase64: privateDer.toString('base64'),
    publicKeyPem: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
  };
}

const SNAPSHOT_RE = /^\d{4}-\d{2}-\d{2}\.json(\.sig)?$/;

async function atomicWrite(path: string, data: string): Promise<void> {
  const tmp = `${path}.tmp-${process.pid}-${Math.random().toString(36).slice(2, 10)}`;
  await writeFile(tmp, data, 'utf8');
  await rename(tmp, path);
}

function normalizeRegistry(raw: any): RegistryFile {
  return {
    version: 1,
    updated_at: typeof raw?.updated_at === 'string' ? raw.updated_at : new Date(0).toISOString(),
    next_number: Number.isInteger(raw?.next_number) && raw.next_number > 0 ? raw.next_number : 1,
    entries: Array.isArray(raw?.entries) ? raw.entries : [],
    suppressed: Array.isArray(raw?.suppressed) ? raw.suppressed : [],
    changes: Array.isArray(raw?.changes) ? raw.changes : [],
  };
}

export class RegistryStore {
  private cache: { registry: RegistryFile; mtimeMs: number } | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private now: () => Date;
  readonly dataDir: string;
  readonly signingKey?: string;

  constructor(opts: RegistryStoreOptions) {
    this.dataDir = opts.dataDir;
    this.signingKey = opts.signingKey;
    this.now = opts.now ?? (() => new Date());
    if (this.signingKey) loadPrivateKey(this.signingKey); // fail fast on a bad key
  }

  get registryPath(): string {
    return join(this.dataDir, 'registry.json');
  }

  get snapshotsDir(): string {
    return join(this.dataDir, 'snapshots');
  }

  /**
   * Returns the current registry. The returned object is shared and must be
   * treated as read-only; mutate only through update().
   */
  private async readFromDisk(): Promise<RegistryFile> {
    try {
      const st = await stat(this.registryPath);
      const raw = await readFile(this.registryPath, 'utf8');
      const parsed = normalizeRegistry(JSON.parse(raw));
      this.cache = { registry: parsed, mtimeMs: st.mtimeMs };
      return parsed;
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') {
        const empty = emptyRegistry(this.now().toISOString());
        this.cache = null;
        return empty;
      }
      throw err;
    }
  }

  async load(): Promise<RegistryFile> {
    try {
      const st = await stat(this.registryPath);
      if (this.cache && this.cache.mtimeMs === st.mtimeMs) return this.cache.registry;
      return await this.readFromDisk();
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') {
        return emptyRegistry(this.now().toISOString());
      }
      throw err;
    }
  }

  /**
   * Cross-process lock so the web process's live checks and a cron scanner do
   * not overwrite each other's registry updates.
   */
  private async withFileLock<T>(fn: () => Promise<T>): Promise<T> {
    await mkdir(this.dataDir, { recursive: true });
    const lockPath = join(this.dataDir, 'registry.lock');
    const deadline = Date.now() + 15_000;
    let handle: Awaited<ReturnType<typeof open>> | null = null;
    while (!handle) {
      try {
        handle = await open(lockPath, 'wx');
      } catch (err: unknown) {
        if ((err as NodeJS.ErrnoException)?.code !== 'EEXIST') throw err;
        try {
          const st = await stat(lockPath);
          if (Date.now() - st.mtimeMs > 30_000) {
            await unlink(lockPath).catch(() => undefined);
            continue;
          }
        } catch {
          // lock disappeared; retry immediately
        }
        if (Date.now() > deadline) throw new Error('registry lock timeout');
        await new Promise((resolve) => setTimeout(resolve, 35 + Math.random() * 60));
      }
    }
    try {
      await handle.writeFile(`${process.pid} ${new Date().toISOString()}\n`);
      return await fn();
    } finally {
      await handle.close().catch(() => undefined);
      await unlink(lockPath).catch(() => undefined);
    }
  }

  /** Serialized, lock-guarded read-modify-write against the on-disk registry. */
  async update<T>(fn: (reg: RegistryFile) => T | Promise<T>): Promise<T> {
    const run = this.queue.then(() =>
      this.withFileLock(async () => {
        const current = await this.readFromDisk();
        const draft = structuredClone(current);
        const result = await fn(draft);
        draft.updated_at = this.now().toISOString();
        await this.write(draft);
        return result;
      }),
    );
    this.queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private async write(reg: RegistryFile): Promise<void> {
    await mkdir(this.dataDir, { recursive: true });
    await mkdir(this.snapshotsDir, { recursive: true });
    const json = JSON.stringify(reg, null, 2) + '\n';
    await atomicWrite(this.registryPath, json);

    const day = reg.updated_at.slice(0, 10);
    const snapPath = join(this.snapshotsDir, `${day}.json`);
    await atomicWrite(snapPath, json);
    if (this.signingKey) {
      await atomicWrite(`${snapPath}.sig`, signSnapshot(json, this.signingKey) + '\n');
    }

    const st = await stat(this.registryPath);
    this.cache = { registry: reg, mtimeMs: st.mtimeMs };
  }

  async readSnapshot(file: string): Promise<{ body: string; contentType: string } | null> {
    if (!SNAPSHOT_RE.test(file)) return null;
    try {
      const body = await readFile(join(this.snapshotsDir, file), 'utf8');
      return {
        body,
        contentType: file.endsWith('.sig') ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8',
      };
    } catch {
      return null;
    }
  }
}
