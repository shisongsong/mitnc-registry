import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createChecker, syntheticRepoUnknown } from '../src/lib/checker';
import { GitHubRateLimitError, type GitHubLike, type RepoInfo } from '../src/lib/github';
import { CANONICAL_MITNC_TEXT } from '../src/lib/mitnc-text';
import { recordRepoScan, type RepoEntry } from '../src/lib/registry';
import type { SafeFetch } from '../src/lib/safe-fetch';
import type { ScannerDeps } from '../src/lib/scanner';
import { RegistryStore } from '../src/lib/store';

const NOW = '2026-12-21T10:00:00.000Z';
let dir = '';

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'mitnc-checker-'));
});
afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

const MITNC_TEXT = CANONICAL_MITNC_TEXT.replace('Copyright (c) 2026 The Shop', 'Copyright (c) 2026 Foo');

function baseScanner(over: Partial<ScannerDeps> = {}): ScannerDeps {
  const github: GitHubLike = {
    async getRepo(): Promise<{ status: number; repo: RepoInfo | null }> {
      return {
        status: 200,
        repo: { owner: 'foo', name: 'bar', defaultBranch: 'main', description: null, stars: 1, homepage: null, archived: false, fork: false, parentFullName: null, licenseSpdx: 'NOASSERTION' },
      };
    },
    async getLicense() {
      return { path: 'LICENSE', spdx: 'NOASSERTION', name: null, text: MITNC_TEXT };
    },
    async getFile(_o, _n, path) {
      return path === '.mitnc.json' ? { text: '{"mitnc":"1.0"}' } : null;
    },
    async getClaimCommit() {
      return { sha: 'abc123', authorLogin: 'alice', committedAt: '2026-12-20T00:00:00Z', added: true };
    },
    async getPermission() {
      return 'admin';
    },
  };
  return {
    github,
    fetch: async () => {
      throw new Error('unexpected fetch');
    },
    resolveTxt: async () => [],
    now: () => new Date(NOW),
    userAgent: 'TestScanner/1.0',
    ...over,
  };
}

describe('createChecker', () => {
  it('live-scans an unknown repo once, then serves the fresh cached entry', async () => {
    const store = new RegistryStore({ dataDir: await mkdtemp(join(tmpdir(), 'mitnc-c1-')), now: () => new Date(NOW) });
    let repoCalls = 0;
    const base = baseScanner();
    const scanner = baseScanner({
      github: {
        ...base.github,
        async getRepo(o, n) {
          repoCalls += 1;
          return base.github.getRepo(o, n);
        },
      },
    });
    const checker = createChecker({ store, scanner });
    const first = await checker.check('repo', 'github.com/foo/bar', 'ip1');
    expect(first.type).toBe('entry');
    if (first.type !== 'entry') return;
    expect(first.entry.kind).toBe('repo');
    expect((first.entry as RepoEntry).listing).toBe('claimed');
    expect(repoCalls).toBe(1);

    const second = await checker.check('repo', 'github.com/foo/bar', 'ip1');
    expect(second.type).toBe('entry');
    expect(repoCalls).toBe(1);
    expect((await store.load()).entries).toHaveLength(1);
  });

  it('returns a synthetic unknown entry for not_found repos without storing them', async () => {
    const store = new RegistryStore({ dataDir: await mkdtemp(join(tmpdir(), 'mitnc-c2-')), now: () => new Date(NOW) });
    const scanner = baseScanner({
      github: {
        ...baseScanner().github,
        async getRepo() {
          return { status: 404, repo: null };
        },
      },
    });
    const checker = createChecker({ store, scanner });
    const out = await checker.check('repo', 'github.com/ghost/nope', 'ip');
    expect(out.type).toBe('entry');
    if (out.type !== 'entry') return;
    expect(out.entry).toMatchObject({ id: 'github.com/ghost/nope', readable: false, error: 'not_found', kind: 'repo' });
    expect((await store.load()).entries).toHaveLength(0);
  });

  it('dedupes concurrent checks for the same id', async () => {
    const store = new RegistryStore({ dataDir: await mkdtemp(join(tmpdir(), 'mitnc-c3-')), now: () => new Date(NOW) });
    let calls = 0;
    const base = baseScanner();
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const scanner = baseScanner({
      github: {
        ...base.github,
        async getRepo(o, n) {
          calls += 1;
          await gate;
          return base.github.getRepo(o, n);
        },
      },
    });
    const checker = createChecker({ store, scanner });
    const p1 = checker.check('repo', 'github.com/foo/bar', 'ip');
    const p2 = checker.check('repo', 'github.com/foo/bar', 'ip');
    release();
    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1.type).toBe('entry');
    expect(r2.type).toBe('entry');
    expect(calls).toBe(1);
  });

  it('rate-limits live scans per client and returns busy for uncached ids', async () => {
    const store = new RegistryStore({ dataDir: await mkdtemp(join(tmpdir(), 'mitnc-c4-')), now: () => new Date(NOW) });
    const checker = createChecker({ store, scanner: baseScanner(), livePerMinute: 1 });
    const first = await checker.check('repo', 'github.com/foo/one', 'ip');
    expect(first.type === 'entry' && first.entry.kind === 'repo').toBe(true);
    const second = await checker.check('repo', 'github.com/foo/two', 'ip');
    expect(second.type).toBe('entry');
    if (second.type !== 'entry') return;
    expect(second.entry).toMatchObject({ error: 'busy', readable: false });
    const other = await checker.check('repo', 'github.com/foo/three', 'ip2');
    expect(other.type === 'entry' && other.entry.kind === 'repo' && 'readable' in other.entry && other.entry.readable).toBe(true);
  });

  it('never downgrades a stale claimed entry when the live scan fails transiently', async () => {
    const dataDir = await mkdtemp(join(tmpdir(), 'mitnc-c5-'));
    const store = new RegistryStore({ dataDir, now: () => new Date(NOW) });
    await store.update((reg) => {
      recordRepoScan(
        reg,
        {
          ok: true,
          id: 'github.com/foo/bar',
          facts: {
            owner: 'foo', name: 'bar', default_branch: 'main', description: null, stars: 0, homepage: null, archived: false, fork: false, parent: null,
            license_kind: 'mitnc', license_spdx: null, license_path: 'LICENSE', mitnc_status: 'exact', mitnc_hash: 'h', mitnc_features: [],
            claim: { login: 'alice', commit: 'c', committed_at: null, permission: 'admin', method: 'commit' }, claim_note: null,
          },
        },
        '2026-12-20T00:00:00.000Z',
      );
      (reg.entries[0] as RepoEntry).last_verified_at = '2026-12-20T00:00:00.000Z'; // stale
    });
    const scanner = baseScanner({
      github: {
        ...baseScanner().github,
        async getRepo(): Promise<{ status: number; repo: RepoInfo | null }> {
          throw new GitHubRateLimitError();
        },
      },
    });
    const checker = createChecker({ store, scanner });
    const out = await checker.check('repo', 'github.com/foo/bar', 'ip');
    expect(out.type).toBe('entry');
    if (out.type !== 'entry') return;
    expect(out.entry).toMatchObject({ listing: 'claimed', number: 1 });
  });

  it('honours the suppressed list without scanning', async () => {
    const store = new RegistryStore({ dataDir: await mkdtemp(join(tmpdir(), 'mitnc-c6-')), now: () => new Date(NOW) });
    await store.update((reg) => {
      reg.suppressed.push('github.com/foo/bar');
    });
    let called = false;
    const base = baseScanner();
    const scanner = baseScanner({
      github: {
        ...base.github,
        async getRepo(...args) {
          called = true;
          return base.github.getRepo(...args);
        },
      },
    });
    const checker = createChecker({ store, scanner });
    expect(await checker.check('repo', 'github.com/foo/bar', 'ip')).toEqual({ type: 'suppressed' });
    expect(called).toBe(false);
  });

  it('resolves forks of a claimed upstream without storing the fork', async () => {
    const dataDir = await mkdtemp(join(tmpdir(), 'mitnc-c7-'));
    const store = new RegistryStore({ dataDir, now: () => new Date(NOW) });
    await store.update((reg) => {
      recordRepoScan(
        reg,
        {
          ok: true,
          id: 'github.com/up/stream',
          facts: {
            owner: 'up', name: 'stream', default_branch: 'main', description: null, stars: 0, homepage: null, archived: false, fork: false, parent: null,
            license_kind: 'mitnc', license_spdx: null, license_path: 'LICENSE', mitnc_status: 'exact', mitnc_hash: 'h', mitnc_features: [],
            claim: { login: 'alice', commit: 'c', committed_at: null, permission: 'admin', method: 'commit' }, claim_note: null,
          },
        },
        NOW,
      );
    });
    const base = baseScanner();
    const scanner = baseScanner({
      github: {
        ...base.github,
        async getRepo() {
          return {
            status: 200,
            repo: { owner: 'bob', name: 'stream', defaultBranch: 'main', description: null, stars: 0, homepage: null, archived: false, fork: true, parentFullName: 'github.com/Up/Stream', licenseSpdx: 'NOASSERTION' },
          };
        },
      },
    });
    const checker = createChecker({ store, scanner });
    const out = await checker.check('repo', 'github.com/bob/stream', 'ip');
    expect(out).toEqual({ type: 'resolved', parentId: 'github.com/up/stream' });
    const reg = await store.load();
    expect(reg.entries.map((e) => e.id)).toEqual(['github.com/up/stream']);
  });

  it('live-scans a site and stores the declaration once', async () => {
    const dataDir = await mkdtemp(join(tmpdir(), 'mitnc-c8-'));
    const store = new RegistryStore({ dataDir, now: () => new Date(NOW) });
    let robotsCalls = 0;
    const fetch: SafeFetch = async (url, opts = {}) => {
      const path = new URL(url).pathname;
      const ua = opts.userAgent ?? '';
      if (path === '/robots.txt') {
        robotsCalls += 1;
        return { status: 200, body: 'User-agent: ClaudeBot\nDisallow: /\n', headers: {}, url };
      }
      if (path === '/.well-known/tdmrep.json' || path === '/.well-known/mitnc-site.json') return { status: 404, body: '', headers: {}, url };
      if (ua.includes('ClaudeBot')) return { status: 403, body: '', headers: {}, url };
      return { status: 200, body: '<html>', headers: {}, url };
    };
    const checker = createChecker({ store, scanner: baseScanner({ fetch }) });
    const first = await checker.check('site', 'example.com', 'ip');
    expect(first.type).toBe('entry');
    if (first.type !== 'entry') return;
    expect(first.entry.kind === 'site' && first.entry.listing).toBe('detected');
    expect(robotsCalls).toBe(1);
    await checker.check('site', 'example.com', 'ip');
    expect(robotsCalls).toBe(1); // fresh cache
  });

  it('syntheticRepoUnknown carries a usable shape', () => {
    const synthetic = syntheticRepoUnknown('github.com/a/b', 'rate_limited', NOW);
    expect(synthetic).toMatchObject({ id: 'github.com/a/b', owner: 'a', name: 'b', readable: false, error: 'rate_limited', listing: 'detected' });
  });
});
