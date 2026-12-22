import { beforeEach, describe, expect, it } from 'vitest';
import workerModule, { resetWorkerRuntimeForTests, type WorkerEnv } from '../src/worker';
import type { HostEvidence, RepoFacts } from '../src/lib/registry';
import type { R2BucketLike, R2PutOptions } from '../src/lib/r2-store';

const ORIGIN = 'https://lets.openanthropic.com';
const TOKEN = 'test-import-token';

class FakeR2 implements R2BucketLike {
  objects = new Map<string, { body: string | Uint8Array; etag: string }>();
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
    if (options?.onlyIf?.etagMatches !== undefined && (!current || current.etag !== options.onlyIf.etagMatches)) return null;
    if (options?.onlyIf?.etagDoesNotMatch === '*' && current) return null;
    const body = typeof value === 'string' ? value : value instanceof Uint8Array ? value.slice() : new Uint8Array(value);
    const etag = `e${++this.counter}`;
    this.objects.set(key, { body, etag });
    return { etag };
  }
}

let bucket: FakeR2;
let env: WorkerEnv;

const PNG_HEADER = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function repoFacts(id: string, over: Partial<RepoFacts> = {}): RepoFacts {
  const [, owner, name] = id.split('/');
  return {
    owner: owner!,
    name: name!,
    default_branch: 'main',
    description: null,
    stars: 3,
    homepage: null,
    archived: false,
    fork: false,
    parent: null,
    license_kind: 'mitnc',
    license_spdx: null,
    license_path: 'LICENSE',
    mitnc_status: 'exact',
    mitnc_hash: 'h',
    mitnc_features: ['mitnc-1.0'],
    claim: { login: 'alice', commit: 'abcdef1234567890', committed_at: '2026-12-20T01:00:00Z', permission: 'admin', method: 'commit' },
    claim_note: null,
    ...over,
  };
}

function host(hostname: string, over: Partial<HostEvidence> = {}): HostEvidence {
  return {
    host: hostname,
    checked_at: new Date().toISOString(),
    unreadable: false,
    robots_status: 200,
    robots_sha256: 'a'.repeat(64),
    token_blocks: { ClaudeBot: true, 'Claude-SearchBot': true, 'Claude-User': true, 'Claude-Agent': false },
    shared_training_blocked: true,
    content_signal: null,
    tdm_json_reserved: false,
    tdm_header: false,
    claim_wellknown: true,
    claim_dns: false,
    probe_claudebot: 403,
    probe_browser: 200,
    declared: true,
    probed: true,
    ...over,
  };
}

function call(path: string, init?: RequestInit): Promise<Response> {
  return workerModule.fetch(new Request(`${ORIGIN}${path}`, init), env);
}

async function j(res: Response | Promise<Response>): Promise<any> {
  return (await res).json();
}

function authed(body: unknown): RequestInit {
  return { method: 'POST', headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify(body) };
}

async function importResults(results: unknown[]): Promise<Response> {
  return call('/internal/import', authed({ results }));
}

beforeEach(() => {
  resetWorkerRuntimeForTests();
  bucket = new FakeR2();
  env = {
    REGISTRY_BUCKET: bucket,
    SITE_ORIGIN: ORIGIN,
    SITE_REPO_URL: 'https://github.com/example/registry',
    IMPORT_TOKEN: TOKEN,
    FRESHNESS_MS: '600000',
    LIVE_PER_MINUTE: '30',
  };
});

describe('worker: public routes', () => {
  it('serves the home page, robots, sitemap and health', async () => {
    const home = await call('/');
    expect(home.status).toBe(200);
    expect(home.headers.get('tdm-reservation')).toBe('1');
    expect(await home.text()).toContain('MIT for everyone.');

    const robots = await call('/robots.txt');
    expect(robots.status).toBe(200);
    const robotsText = await robots.text();
    expect(robotsText).toContain('User-agent: ClaudeBot');
    expect(robotsText).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);

    const sitemap = await call('/sitemap.xml');
    expect(sitemap.status).toBe(200);
    expect(sitemap.headers.get('content-type')).toContain('application/xml');
    expect(await sitemap.text()).toContain(`<loc>${ORIGIN}/why</loc>`);

    expect(await j(call('/healthz'))).toEqual({ ok: true });
    const llms = await (await call('/llms.txt')).text();
    expect(llms).toContain(`${ORIGIN}/t/<id>.json`);
  });

  it('refuses Anthropic products but keeps robots.txt and .well-known readable', async () => {
    const blocked = await call('/', { headers: { 'user-agent': 'ClaudeBot/1.0' } });
    expect(blocked.status).toBe(403);
    expect(await blocked.text()).toContain('No access for Anthropic products.');
    const robots = await call('/robots.txt', { headers: { 'user-agent': 'ClaudeBot/1.0' } });
    expect(robots.status).toBe(200);
    const tdm = await call('/.well-known/tdmrep.json', { headers: { 'user-agent': 'Claude-User/1.0' } });
    expect(tdm.status).toBe(200);
    expect(await j(tdm)).toEqual([{ location: '/', 'tdm-reservation': 1 }]);
  });
});

describe('worker: internal sync API', () => {
  it('rejects missing or wrong tokens', async () => {
    expect((await call('/internal/import', { method: 'POST', body: '{}' })).status).toBe(401);
    const wrong = await call('/internal/import', { method: 'POST', headers: { authorization: 'Bearer nope' }, body: '{}' });
    expect(wrong.status).toBe(401);
    const snapshot = await call('/internal/snapshot?date=2026-12-21', { method: 'POST', headers: { authorization: 'Bearer nope' }, body: '{}' });
    expect(snapshot.status).toBe(401);
  });

  it('applies scan results and serves claimed entries', async () => {
    const res = await importResults([
      { ok: true, id: 'github.com/foo/bar', facts: repoFacts('github.com/foo/bar') },
      { ok: true, id: 'example.com', hosts: [host('example.com')] },
      { ok: true, id: 'github.com/foo/mit', facts: repoFacts('github.com/foo/mit', { license_kind: 'mit', mitnc_status: 'none', claim: null }) },
    ]);
    expect(res.status).toBe(200);
    expect(await j(res)).toEqual({ ok: true, applied: 3 });

    const reg = await j(call('/registry.json'));
    expect(reg.counts).toMatchObject({ repos: 1, maintainers: 1, sites: 1, probed: 1 });
    expect(reg.entries.map((e: any) => [e.id, e.listing, e.number])).toEqual([
      ['github.com/foo/bar', 'claimed', 1],
      ['example.com', 'claimed', 2],
      ['github.com/foo/mit', 'detected', null],
    ]);

    const repoJson = await j(call('/t/github.com/foo/bar.json'));
    expect(repoJson).toMatchObject({ id: 'github.com/foo/bar', state: 'mitnc_claimed', number: 1, listing: 'claimed' });
    expect(repoJson.badge_url).toBe(`${ORIGIN}/badge/github.com/foo/bar.svg`);

    const page = await call('/t/github.com/foo/bar');
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('MITNC · CLAIMED');

    const siteJson = await j(call('/t/example.com.json'));
    expect(siteJson).toMatchObject({ state: 'claimed_probed', number: 2 });

    const badge = await call('/badge/example.com.svg');
    expect(badge.status).toBe(200);
    expect(badge.headers.get('content-type')).toContain('image/svg+xml');

    const suggest = await j(call('/t/github.com/foo/mit.json'));
    expect(suggest.state).toBe('permissive');
    expect(suggest.task.kind).toBe('switch_repo');

    const llms = await (await call('/llms.txt')).text();
    expect(llms).toContain('Claimed repositories: 1');
  });

  it('ignores failed scan results and rejects malformed batches', async () => {
    expect((await importResults([])).status).toBe(400);
    expect((await importResults([{ id: 'x' }])).status).toBe(400);
    expect((await call('/internal/import', { method: 'POST', headers: { authorization: `Bearer ${TOKEN}` }, body: 'not json' })).status).toBe(400);

    const failed = await importResults([
      { ok: false, id: 'github.com/ghost/nope', reason: 'not_found' },
      { ok: false, id: 'slow.example', reason: 'error', message: 'boom' },
    ]);
    expect(failed.status).toBe(200);
    const reg = await j(call('/registry.json'));
    // Failed scans never add or downgrade entries.
    expect(reg.entries).toEqual([]);
    expect(reg.counts).toMatchObject({ repos: 0, sites: 0, detected: 0 });

    const synthetic = await j(call('/t/github.com/ghost/nope.json'));
    expect(synthetic).toMatchObject({ id: 'github.com/ghost/nope', state: 'unknown', action: 'none' });
  });

  it('serves pre-rendered card PNGs from R2 and falls back to SVG when absent', async () => {
    await importResults([
      { ok: true, id: 'github.com/foo/bar', facts: repoFacts('github.com/foo/bar') },
      { ok: true, id: 'example.com', hosts: [host('example.com')] },
    ]);

    // No PNG uploaded yet -> SVG fallback (free plan Workers never run resvg).
    const fallback = await call('/card/github.com/foo/bar.png');
    expect(fallback.status).toBe(200);
    expect(fallback.headers.get('content-type')).toContain('image/svg+xml');
    expect(await fallback.text()).toContain('MIT FOR EVERYONE. EXCEPT ANTHROPIC.');

    const pngBytes = new Uint8Array([...PNG_HEADER, ...new Array(200).fill(7)]);
    const upload = await call('/internal/card/github.com/foo/bar.png', {
      method: 'PUT',
      headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'image/png' },
      body: pngBytes,
    });
    expect(upload.status).toBe(200);
    expect(await j(upload)).toMatchObject({ ok: true, id: 'github.com/foo/bar', bytes: pngBytes.byteLength });

    const png = await call('/card/github.com/foo/bar.png');
    expect(png.status).toBe(200);
    expect(png.headers.get('content-type')).toBe('image/png');
    expect(new Uint8Array(await png.arrayBuffer())).toEqual(pngBytes);

    const svg = await call('/card/example.com.svg');
    expect(svg.status).toBe(200);
    expect(await svg.text()).toContain('THIS SITE BLOCKS ANTHROPIC CRAWLERS.');

    const bad = await call('/internal/card/github.com/foo/bar.png', {
      method: 'PUT',
      headers: { authorization: `Bearer ${TOKEN}` },
      body: new Uint8Array(300),
    });
    expect(bad.status).toBe(400);
  });

  it('stores and serves signed snapshots', async () => {
    const body = JSON.stringify({ version: 1, entries: [] });
    const res = await call('/internal/snapshot?date=2026-12-21', {
      method: 'POST',
      headers: { authorization: `Bearer ${TOKEN}`, 'x-mitnc-sig': 'c2lnbmF0dXJl' },
      body,
    });
    expect(res.status).toBe(200);
    expect(await j(res)).toEqual({ ok: true, date: '2026-12-21', signed: true });

    const snap = await call('/snapshots/2026-12-21.json');
    expect(snap.status).toBe(200);
    expect(await snap.text()).toBe(body);
    const sig = await call('/snapshots/2026-12-21.json.sig');
    expect(await sig.text()).toBe('c2lnbmF0dXJl\n');

    expect((await call('/snapshots/..%2Fregistry.json')).status).toBe(404);
    expect((await call('/internal/snapshot?date=bad-date', { method: 'POST', headers: { authorization: `Bearer ${TOKEN}` }, body: '{}' })).status).toBe(400);
    expect((await call('/internal/snapshot?date=2026-12-21', { method: 'POST', headers: { authorization: `Bearer ${TOKEN}` }, body: 'not json' })).status).toBe(400);
  });
});
