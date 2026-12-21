import { describe, expect, it } from 'vitest';
import { GitHubRateLimitError, GitHubRequestError, type ClaimCommitInfo, type GitHubLike, type LicenseFileInfo, type Permission, type RepoInfo } from '../src/lib/github';
import { CANONICAL_MITNC_TEXT } from '../src/lib/mitnc-text';
import { BROWSER_PROBE_UA, CLAUDEBOT_PROBE_UA, scanHost, scanRepo, scanSite, type ScannerDeps } from '../src/lib/scanner';
import type { SafeFetch, SafeFetchOptions, FetchResult } from '../src/lib/safe-fetch';

const NOW = () => new Date('2026-12-21T10:00:00.000Z');

function repoInfo(over: Partial<RepoInfo> = {}): RepoInfo {
  return {
    owner: 'Foo',
    name: 'Bar',
    defaultBranch: 'main',
    description: 'a repo',
    stars: 12,
    homepage: null,
    archived: false,
    fork: false,
    parentFullName: null,
    licenseSpdx: 'MIT',
    ...over,
  };
}

interface FakeGithubState {
  repo?: { status: number; repo: RepoInfo | null } | Error;
  license?: LicenseFileInfo | null | Error;
  files?: Record<string, string | null>;
  commit?: ClaimCommitInfo | null;
  permission?: Permission;
}

function fakeGithub(state: FakeGithubState = {}): GitHubLike {
  const maybeThrow = <T,>(v: T | Error): T => {
    if (v instanceof Error) throw v;
    return v;
  };
  return {
    async getRepo() {
      return maybeThrow(state.repo ?? { status: 200, repo: repoInfo() });
    },
    async getLicense() {
      return maybeThrow(state.license === undefined ? null : state.license);
    },
    async getFile(_o, _n, path) {
      const files = state.files ?? {};
      const text = files[path] ?? null;
      return text == null ? null : { text };
    },
    async getClaimCommit() {
      return maybeThrow(state.commit === undefined ? null : state.commit);
    },
    async getPermission() {
      return maybeThrow(state.permission ?? 'none');
    },
  };
}

function deps(over: Partial<ScannerDeps> = {}): ScannerDeps {
  return {
    github: fakeGithub(),
    fetch: async () => {
      throw new Error('unexpected fetch');
    },
    resolveTxt: async () => [],
    now: NOW,
    userAgent: 'TestScanner/1.0',
    ...over,
  };
}

const MITNC_TEXT = CANONICAL_MITNC_TEXT.replace('Copyright (c) 2026 The Shop', 'Copyright (c) 2026 Foo');

describe('scanRepo', () => {
  it('detects MITNC and verifies a claim commit by a writer', async () => {
    const d = deps({
      github: fakeGithub({
        license: { path: 'LICENSE', spdx: 'NOASSERTION', name: 'Other', text: MITNC_TEXT },
        files: { '.mitnc.json': '{"mitnc":"1.0"}' },
        commit: { sha: 'deadbeef', authorLogin: 'alice', committedAt: '2026-12-20T01:02:03Z', added: true },
        permission: 'write',
      }),
    });
    const res = await scanRepo('github.com/foo/bar', d);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.facts.license_kind).toBe('mitnc');
    expect(res.facts.mitnc_status).toBe('exact');
    expect(res.facts.mitnc_hash).toBeTruthy();
    expect(res.facts.claim).toEqual({ login: 'alice', commit: 'deadbeef', committed_at: '2026-12-20T01:02:03Z', permission: 'write', method: 'commit' });
  });

  it('MITNC without a claim file stays unclaimed', async () => {
    const d = deps({ github: fakeGithub({ license: { path: 'LICENSE', spdx: 'NOASSERTION', name: null, text: MITNC_TEXT } }) });
    const res = await scanRepo('github.com/foo/bar', d);
    expect(res.ok && res.facts.claim).toBeNull();
    expect(res.ok && res.facts.license_kind).toBe('mitnc');
  });

  it.each([
    [{ added: false }, 'claim_commit_not_added'],
    [{ authorLogin: null }, 'claim_commit_unlinked'],
  ] as const)('rejects invalid claim commits', async (commitOver, note) => {
    const d = deps({
      github: fakeGithub({
        license: { path: 'LICENSE', spdx: null, name: null, text: MITNC_TEXT },
        files: { '.mitnc.json': '{"mitnc":"1.0"}' },
        commit: { sha: 'x', authorLogin: 'alice', committedAt: null, added: true, ...commitOver },
        permission: 'admin',
      }),
    });
    const res = await scanRepo('github.com/foo/bar', d);
    expect(res.ok && res.facts.claim).toBeNull();
    expect(res.ok && res.facts.claim_note).toBe(note);
  });

  it('rejects claim commits by readers and ignores invalid claim files', async () => {
    const readOnly = deps({
      github: fakeGithub({
        license: { path: 'LICENSE', spdx: null, name: null, text: MITNC_TEXT },
        files: { '.mitnc.json': '{"mitnc":"1.0"}' },
        commit: { sha: 'x', authorLogin: 'bob', committedAt: null, added: true },
        permission: 'read',
      }),
    });
    const r1 = await scanRepo('github.com/foo/bar', readOnly);
    expect(r1.ok && r1.facts.claim).toBeNull();
    expect(r1.ok && r1.facts.claim_note).toBe('claim_permission_read');

    const badFile = deps({
      github: fakeGithub({
        license: { path: 'LICENSE', spdx: null, name: null, text: MITNC_TEXT },
        files: { '.mitnc.json': '{"hello":"world"}' },
        commit: { sha: 'x', authorLogin: 'alice', committedAt: null, added: true },
        permission: 'admin',
      }),
    });
    const r2 = await scanRepo('github.com/foo/bar', badFile);
    expect(r2.ok && r2.facts.claim).toBeNull();
    expect(r2.ok && r2.facts.claim_note).toBe('invalid_claim_file');
  });

  it('classifies MIT, other and no-license repos', async () => {
    const mit = await scanRepo('github.com/foo/bar', deps({ github: fakeGithub({ license: null }) }));
    expect(mit.ok && mit.facts.license_kind).toBe('mit');

    const none = await scanRepo(
      'github.com/foo/bar',
      deps({ github: fakeGithub({ repo: { status: 200, repo: repoInfo({ licenseSpdx: null }) }, license: null }) }),
    );
    expect(none.ok && none.facts.license_kind).toBe('none');

    const other = await scanRepo(
      'github.com/foo/bar',
      deps({ github: fakeGithub({ repo: { status: 200, repo: repoInfo({ licenseSpdx: 'GPL-3.0' }) }, license: null }) }),
    );
    expect(other.ok && other.facts.license_kind).toBe('other');
  });

  it('falls back to a raw LICENSE file when the license endpoint returns nothing', async () => {
    const d = deps({ github: fakeGithub({ license: null, files: { LICENSE: MITNC_TEXT } }) });
    const res = await scanRepo('github.com/foo/bar', d);
    expect(res.ok && res.facts.license_kind).toBe('mitnc');
  });

  it('maps fork parent to a canonical id and keeps metadata', async () => {
    const d = deps({
      github: fakeGithub({
        repo: { status: 200, repo: repoInfo({ fork: true, parentFullName: 'github.com/Up/Stream', archived: true, homepage: 'https://example.com', stars: 99 }) },
      }),
    });
    const res = await scanRepo('github.com/foo/bar', d);
    expect(res.ok && res.facts.parent).toBe('github.com/up/stream');
    expect(res.ok && res.facts.archived).toBe(true);
    expect(res.ok && res.facts.homepage).toBe('https://example.com');
    expect(res.ok && res.facts.stars).toBe(99);
  });

  it('reports not_found, rate limits and errors', async () => {
    expect(await scanRepo('github.com/foo/bar', deps({ github: fakeGithub({ repo: { status: 404, repo: null } }) }))).toMatchObject({ ok: false, reason: 'not_found' });
    expect(await scanRepo('github.com/foo/bar', deps({ github: fakeGithub({ repo: new GitHubRateLimitError() }) }))).toMatchObject({ ok: false, reason: 'rate_limited' });
    expect(await scanRepo('github.com/foo/bar', deps({ github: fakeGithub({ repo: new GitHubRequestError(500, 'boom') }) }))).toMatchObject({ ok: false, reason: 'error' });
    expect(await scanRepo('not-a-repo', deps())).toMatchObject({ ok: false, reason: 'error' });
  });
});

interface HostRoutes {
  robots?: FetchResult | Error | null;
  home?: FetchResult | Error;
  tdm?: FetchResult | Error;
  claim?: FetchResult | Error;
  probe?: (ua: string) => FetchResult | Error;
}

function res(status: number, body = '', headers: Record<string, string> = {}): FetchResult {
  return { status, body, headers, url: 'https://example.com/' };
}

function hostFetch(routes: HostRoutes): SafeFetch {
  return async (url: string, opts: SafeFetchOptions = {}): Promise<FetchResult> => {
    const ua = opts.userAgent ?? '';
    const path = new URL(url).pathname;
    if (path === '/robots.txt' && routes.robots !== undefined) {
      if (routes.robots instanceof Error) throw routes.robots;
      if (routes.robots === null) throw new Error('network');
      return routes.robots;
    }
    if (path === '/robots.txt') return res(404);
    if (path === '/.well-known/tdmrep.json') {
      const r = routes.tdm ?? res(404);
      if (r instanceof Error) throw r;
      return r;
    }
    if (path === '/.well-known/mitnc-site.json') {
      const r = routes.claim ?? res(404);
      if (r instanceof Error) throw r;
      return r;
    }
    if (ua === CLAUDEBOT_PROBE_UA || ua === BROWSER_PROBE_UA) {
      const fn = routes.probe ?? (() => res(200));
      const r = fn(ua);
      if (r instanceof Error) throw r;
      return r;
    }
    const h = routes.home ?? res(200);
    if (h instanceof Error) throw h;
    return h;
  };
}

const FULL_BLOCK = `User-agent: ClaudeBot\nUser-agent: Claude-SearchBot\nUser-agent: Claude-User\nDisallow: /\n\nUser-agent: __usage_ai-training\nDisallow: /\n`;

describe('scanHost', () => {
  it('collects robots, TDM, claim, probes and derives declared/probed', async () => {
    const fetch = hostFetch({
      robots: res(200, FULL_BLOCK),
      home: res(200, '<html>', { 'tdm-reservation': '1' }),
      tdm: res(200, '[{"location":"/","tdm-reservation":1}]'),
      claim: res(200, '{"mitnc":"1.0","claim":"site"}'),
      probe: (ua) => (ua === CLAUDEBOT_PROBE_UA ? res(403) : res(200)),
    });
    const ev = await scanHost('example.com', deps({ fetch }));
    expect(ev.unreadable).toBe(false);
    expect(ev.token_blocks).toEqual({ ClaudeBot: true, 'Claude-SearchBot': true, 'Claude-User': true, 'Claude-Agent': false });
    expect(ev.shared_training_blocked).toBe(true);
    expect(ev.tdm_json_reserved).toBe(true);
    expect(ev.tdm_header).toBe(true);
    expect(ev.claim_wellknown).toBe(true);
    expect(ev.probe_claudebot).toBe(403);
    expect(ev.probe_browser).toBe(200);
    expect(ev.declared).toBe(true);
    expect(ev.probed).toBe(true);
    expect(ev.robots_sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('declared without probes: probed is false when the browser UA is also blocked', async () => {
    const fetch = hostFetch({
      robots: res(200, FULL_BLOCK),
      probe: (ua) => (ua === CLAUDEBOT_PROBE_UA ? res(403) : res(403)),
    });
    const ev = await scanHost('example.com', deps({ fetch }));
    expect(ev.declared).toBe(true);
    expect(ev.probed).toBe(false);
  });

  it('robots 404 is readable and open', async () => {
    const ev = await scanHost('example.com', deps({ fetch: hostFetch({ robots: res(404) }) }));
    expect(ev.unreadable).toBe(false);
    expect(ev.declared).toBe(false);
    expect(ev.probed).toBe(false);
  });

  it('robots 403 or network failure marks the host unreadable', async () => {
    const blocked = await scanHost('example.com', deps({ fetch: hostFetch({ robots: res(403) }) }));
    expect(blocked.unreadable).toBe(true);
    expect(blocked.unreadable_reason).toBe('blocked');
    const offline = await scanHost('example.com', deps({ fetch: hostFetch({ robots: null }) }));
    expect(offline.unreadable).toBe(true);
    expect(offline.unreadable_reason).toBe('unreachable');
  });

  it('accepts a DNS TXT claim and a tdmrep-only declaration', async () => {
    const fetch = hostFetch({ robots: res(200, 'User-agent: *\nAllow: /\n'), tdm: res(200, '[{"location":"/","tdm-reservation":1}]') });
    const ev = await scanHost('example.com', deps({ fetch, resolveTxt: async (name) => (name === '_mitnc.example.com' ? [['v=mitnc1']] : []) }));
    expect(ev.claim_dns).toBe(true);
    expect(ev.declared).toBe(true);
    expect(ev.probed).toBe(false);
  });

  it('probe network errors become null and never probed', async () => {
    const fetch = hostFetch({ robots: res(200, FULL_BLOCK), probe: () => new Error('nope') });
    const ev = await scanHost('example.com', deps({ fetch }));
    expect(ev.probe_claudebot).toBeNull();
    expect(ev.probed).toBe(false);
  });
});

describe('scanSite', () => {
  it('scans the primary host first and keeps extra hosts', async () => {
    const fetch: SafeFetch = hostFetch({ robots: res(200, FULL_BLOCK) });
    const out = await scanSite('example.com', deps({ fetch }), ['docs.example.com']);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.hosts.map((h) => h.host)).toEqual(['example.com', 'docs.example.com']);
  });
});
