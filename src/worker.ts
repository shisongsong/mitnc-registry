import type { AppConfig } from './config';
import { createApp } from './app';
import { createChecker } from './lib/checker';
import { GitHub } from './lib/github';
import { buildRegistryIndex } from './lib/index-data';
import { R2RegistryStore, type R2BucketLike } from './lib/r2-store';
import { recordRepoScan, recordSiteScan, type RepoScanResult, type SiteScanResult } from './lib/registry';
import { createDohResolveTxt, createWorkerFetch } from './lib/worker-fetch';

export interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

export interface WorkerEnv {
  REGISTRY_BUCKET: R2BucketLike;
  SITE_ORIGIN?: string;
  SITE_REPO_URL?: string;
  GITHUB_TOKEN?: string;
  IMPORT_TOKEN?: string;
  MITNC_PUBLIC_KEY?: string;
  FRESHNESS_MS?: string;
  LIVE_PER_MINUTE?: string;
}

function normalizePem(value: string | undefined): string | undefined {
  if (!value) return undefined;
  if (value.includes('BEGIN')) return value.replace(/\\n/g, '\n');
  return Buffer.from(value.trim(), 'base64').toString('utf8');
}

function configFromEnv(env: WorkerEnv): AppConfig {
  const origin = (env.SITE_ORIGIN ?? 'https://lets.openanthropic.com').replace(/\/+$/, '');
  return {
    origin,
    port: 0,
    dataDir: '',
    siteRepoUrl: (env.SITE_REPO_URL ?? 'https://github.com/mitnc-registry/mitnc-registry').replace(/\/+$/, ''),
    githubToken: env.GITHUB_TOKEN || undefined,
    signingKey: undefined,
    signingPublicKeyPem: normalizePem(env.MITNC_PUBLIC_KEY),
    freshnessMs: Number(env.FRESHNESS_MS ?? 10 * 60 * 1000) || 10 * 60 * 1000,
    livePerMinute: Number(env.LIVE_PER_MINUTE ?? 30) || 30,
    now: () => new Date(),
  };
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const REPO_REASONS = new Set(['not_found', 'rate_limited', 'error']);

function isValidScanResult(raw: unknown): raw is RepoScanResult | SiteScanResult {
  if (!isRecord(raw) || typeof raw.id !== 'string' || raw.id.length === 0 || raw.id.length > 300) return false;
  const isRepo = raw.id.startsWith('github.com/');
  if (raw.ok === true) {
    return isRepo ? isRecord(raw.facts) : Array.isArray(raw.hosts);
  }
  if (raw.ok === false) {
    return typeof raw.reason === 'string' && (!isRepo || REPO_REASONS.has(raw.reason));
  }
  return false;
}

async function handleInternal(
  request: Request,
  url: URL,
  env: WorkerEnv,
  store: R2RegistryStore,
): Promise<Response> {
  const token = env.IMPORT_TOKEN;
  const auth = request.headers.get('authorization') ?? '';
  if (!token || auth !== `Bearer ${token}`) return jsonResponse({ error: 'unauthorized' }, 401);

  const path = url.pathname;

  if (request.method === 'POST' && path === '/internal/import') {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'bad_json' }, 400);
    }
    const results = isRecord(body) && Array.isArray(body.results) ? body.results : [];
    if (results.length === 0 || results.length > 100) return jsonResponse({ error: 'bad_batch' }, 400);
    if (!results.every(isValidScanResult)) return jsonResponse({ error: 'bad_result_shape' }, 400);

    const at = new Date().toISOString();
    try {
      const summary = await store.update((reg) => {
        let applied = 0;
        for (const raw of results) {
          const id = raw.id;
          if (id.startsWith('github.com/')) {
            recordRepoScan(reg, raw as RepoScanResult, at);
          } else {
            recordSiteScan(reg, raw as SiteScanResult, at);
          }
          applied += 1;
        }
        return { applied };
      });
      return jsonResponse({ ok: true, ...summary });
    } catch (err) {
      return jsonResponse({ error: 'update_failed', detail: err instanceof Error ? err.message : 'unknown' }, 500);
    }
  }

  if (request.method === 'POST' && path === '/internal/index') {
    try {
      const reg = await store.load();
      const index = buildRegistryIndex(reg);
      const body = JSON.stringify(index);
      await store.putIndexJson(body);
      return jsonResponse({ ok: true, entries: index.entries.length, bytes: body.length });
    } catch (err) {
      return jsonResponse({ error: 'index_failed', detail: err instanceof Error ? err.message : 'unknown' }, 500);
    }
  }

  if (request.method === 'GET' && path === '/internal/discovery') {
    try {
      const text = await store.getDiscoveryStateJson();
      return new Response(text ?? JSON.stringify({ rejected: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
      });
    } catch (err) {
      return jsonResponse({ error: 'discovery_read_failed', detail: err instanceof Error ? err.message : 'unknown' }, 500);
    }
  }

  if (request.method === 'PUT' && path === '/internal/discovery') {
    const text = await request.text();
    if (!text || text.length > 2_000_000) return jsonResponse({ error: 'bad_body' }, 400);
    try {
      const parsed = JSON.parse(text) as { rejected?: unknown };
      if (!Array.isArray(parsed.rejected)) return jsonResponse({ error: 'bad_shape' }, 400);
    } catch {
      return jsonResponse({ error: 'bad_json' }, 400);
    }
    try {
      await store.putDiscoveryStateJson(text);
      return jsonResponse({ ok: true });
    } catch (err) {
      return jsonResponse({ error: 'discovery_write_failed', detail: err instanceof Error ? err.message : 'unknown' }, 500);
    }
  }

  if (request.method === 'POST' && path === '/internal/snapshot') {
    const date = url.searchParams.get('date') ?? new Date().toISOString().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return jsonResponse({ error: 'bad_date' }, 400);
    const text = await request.text();
    if (!text || text.length > 8_000_000) return jsonResponse({ error: 'bad_body' }, 400);
    try {
      JSON.parse(text);
    } catch {
      return jsonResponse({ error: 'bad_json' }, 400);
    }
    const signature = request.headers.get('x-mitnc-sig') ?? undefined;
    try {
      await store.putSnapshot(`${date}.json`, text, signature);
    } catch (err) {
      return jsonResponse({ error: 'store_failed', detail: err instanceof Error ? err.message : 'unknown' }, 500);
    }
    return jsonResponse({ ok: true, date, signed: Boolean(signature) });
  }

  if (request.method === 'PUT' && path.startsWith('/internal/card/')) {
    let raw = path.slice('/internal/card/'.length);
    if (!raw.endsWith('.png')) return jsonResponse({ error: 'bad_path' }, 400);
    raw = raw.slice(0, -4);
    let id: string;
    try {
      id = decodeURIComponent(raw);
    } catch {
      return jsonResponse({ error: 'bad_id' }, 400);
    }
    if (!id || id.length > 300) return jsonResponse({ error: 'bad_id' }, 400);
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.byteLength < 100 || bytes.byteLength > 4_000_000) return jsonResponse({ error: 'bad_size' }, 400);
    if (!(bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47)) {
      return jsonResponse({ error: 'not_png' }, 400);
    }
    try {
      await store.putCardPng(id, bytes);
    } catch (err) {
      return jsonResponse({ error: 'store_failed', detail: err instanceof Error ? err.message : 'unknown' }, 500);
    }
    return jsonResponse({ ok: true, id, bytes: bytes.byteLength });
  }

  return jsonResponse({ error: 'not_found' }, 404);
}

interface Runtime {
  app: ReturnType<typeof createApp>;
  store: R2RegistryStore;
  config: AppConfig;
}

let runtime: Runtime | null = null;

function getRuntime(env: WorkerEnv): Runtime {
  if (runtime) return runtime;
  const config = configFromEnv(env);
  const store = new R2RegistryStore(env.REGISTRY_BUCKET);
  const github = new GitHub({ token: config.githubToken });
  const checker = createChecker({
    store,
    freshnessMs: config.freshnessMs,
    livePerMinute: config.livePerMinute,
    scanner: {
      github,
      fetch: createWorkerFetch(),
      resolveTxt: createDohResolveTxt(),
      now: config.now,
      userAgent: 'MITNCRegistryBot/1.0',
    },
  });
  const app = createApp({
    config,
    store,
    checker,
    pngStore: { get: (id) => store.getCardPng(id) },
    indexStore: { get: () => store.getIndexJson() },
  });
  runtime = { app, store, config };
  return runtime;
}

/** Test seam: forget the per-isolate cached runtime. */
export function resetWorkerRuntimeForTests(): void {
  runtime = null;
}

export default {
  async fetch(request: Request, env: WorkerEnv, ctx?: WorkerExecutionContext): Promise<Response> {
    const rt = getRuntime(env);
    const url = new URL(request.url);
    if (url.pathname.startsWith('/internal/')) return handleInternal(request, url, env, rt.store);
    return rt.app.fetch(request, env as unknown as Record<string, unknown>, ctx as never);
  },
};
