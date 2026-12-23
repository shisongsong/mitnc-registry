import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp, type AppDeps } from '../src/app';
import { renderCardPng } from '../src/lib/card';
import { INDEXNOW_KEY } from '../src/lib/indexnow';
import { BING_SITE_VERIFICATION, GOOGLE_SITE_VERIFICATION_BODY, GOOGLE_SITE_VERIFICATION_FILE } from '../src/lib/site-verification';
import type { AppConfig } from '../src/config';
import { syntheticRepoUnknown, syntheticSiteUnknown, type Checker } from '../src/lib/checker';
import {
  emptyRegistry,
  findEntry,
  recordRepoScan,
  recordSiteScan,
  type HostEvidence,
  type RegistryFile,
  type RepoFacts,
  type SiteScanResult,
} from '../src/lib/registry';
import { RegistryStore } from '../src/lib/store';

async function j(res: Response | Promise<Response>): Promise<any> {
  return (await res).json();
}

const NOW = '2026-12-21T09:30:00.000Z';
const ORIGIN = 'https://registry.test';
let dir = '';

function repoFacts(id: string, over: Partial<RepoFacts>): RepoFacts {
  const [, owner, name] = id.split('/');
  return {
    owner: owner!,
    name: name!,
    default_branch: 'main',
    description: over.description ?? null,
    stars: 10,
    homepage: null,
    archived: false,
    fork: false,
    parent: null,
    license_kind: 'mit',
    license_spdx: 'MIT',
    license_path: 'LICENSE',
    mitnc_status: 'none',
    mitnc_hash: null,
    mitnc_features: [],
    claim: null,
    claim_note: null,
    ...over,
  };
}

function host(hostname: string, over: Partial<HostEvidence> = {}): HostEvidence {
  return {
    host: hostname,
    checked_at: NOW,
    unreadable: false,
    robots_status: 200,
    robots_sha256: 'a'.repeat(64),
    token_blocks: { ClaudeBot: false, 'Claude-SearchBot': false, 'Claude-User': false, 'Claude-Agent': false },
    shared_training_blocked: false,
    content_signal: null,
    tdm_json_reserved: false,
    tdm_header: false,
    claim_wellknown: false,
    claim_dns: false,
    probe_claudebot: null,
    probe_browser: 200,
    declared: false,
    probed: false,
    ...over,
  };
}

const MITNC_FACTS: Partial<RepoFacts> = {
  license_kind: 'mitnc',
  license_spdx: 'NOASSERTION',
  mitnc_status: 'exact',
  mitnc_hash: 'b'.repeat(64),
  mitnc_features: ['mitnc-1.0'],
};

function buildRegistry(): RegistryFile {
  const reg = emptyRegistry(NOW);
  recordRepoScan(
    reg,
    {
      ok: true,
      id: 'github.com/foo/bar',
      facts: repoFacts('github.com/foo/bar', {
        ...MITNC_FACTS,
        description: 'A claimed <repo> & friends',
        claim: { login: 'alice', commit: 'abcdef1234567890', committed_at: '2026-12-20T01:00:00Z', permission: 'admin', method: 'commit' },
      }),
    },
    NOW,
  );
  recordRepoScan(reg, { ok: true, id: 'github.com/foo/baz', facts: repoFacts('github.com/foo/baz', MITNC_FACTS) }, NOW);
  recordRepoScan(reg, { ok: true, id: 'github.com/foo/mit', facts: repoFacts('github.com/foo/mit', { description: 'Plain MIT' }) }, NOW);
  recordSiteScan(
    reg,
    {
      ok: true,
      id: 'example.com',
      hosts: [
        host('example.com', {
          token_blocks: { ClaudeBot: true, 'Claude-SearchBot': true, 'Claude-User': true, 'Claude-Agent': false },
          shared_training_blocked: true,
          tdm_json_reserved: true,
          claim_wellknown: true,
          probe_claudebot: 403,
          declared: true,
          probed: true,
        }),
      ],
    } satisfies SiteScanResult,
    NOW,
  );
  recordSiteScan(
    reg,
    {
      ok: true,
      id: 'declared.example',
      hosts: [host('declared.example', { token_blocks: { ClaudeBot: true, 'Claude-SearchBot': false, 'Claude-User': false, 'Claude-Agent': false }, declared: true })],
    },
    NOW,
  );
  recordSiteScan(reg, { ok: true, id: 'open.example', hosts: [host('open.example')] }, NOW);
  return reg;
}

function makeConfig(over: Partial<AppConfig> = {}): AppConfig {
  return {
    origin: ORIGIN,
    port: 0,
    dataDir: dir,
    siteRepoUrl: 'https://github.com/example/registry',
    freshnessMs: 600_000,
    livePerMinute: 30,
    now: () => new Date(NOW),
    ...over,
  };
}

function stubChecker(store: RegistryStore): Checker {
  return {
    async check(kind, id) {
      const reg = await store.load();
      if (reg.suppressed.includes(id)) return { type: 'suppressed' };
      if (kind === 'repo' && id === 'github.com/someone/fork') return { type: 'resolved', parentId: 'github.com/foo/bar' };
      const entry = findEntry(reg, id);
      if (entry) return { type: 'entry', entry };
      return {
        type: 'entry',
        entry: kind === 'repo' ? syntheticRepoUnknown(id, 'not_found', NOW) : syntheticSiteUnknown(id, 'rate_limited', NOW),
      };
    },
  };
}

async function setup(over: Partial<AppConfig> = {}): Promise<{ app: ReturnType<typeof createApp>; store: RegistryStore }> {
  const store = new RegistryStore({ dataDir: dir, now: () => new Date(NOW) });
  const reg = buildRegistry();
  reg.suppressed.push('github.com/spam/removed');
  await store.update((draft) => {
    Object.assign(draft, reg);
  });
  const app = createApp({ config: makeConfig(over), store, checker: stubChecker(store), renderPng: (svg) => renderCardPng(svg) });
  return { app, store };
}

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'mitnc-app-'));
});

afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('home', () => {
  it('renders the hero, counts of claimed entries only and the roster', async () => {
    const { app } = await setup();
    const res = await app.request('/');
    expect(res.status).toBe(200);
    expect(res.headers.get('tdm-reservation')).toBe('1');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    const text = await res.text();
    expect(text).toContain('MIT for everyone.');
    expect(text).toContain('Except Anthropic.');
    expect(text).toContain('action="/check"');
    expect(text).toContain('github.com/foo/bar');
    expect(text).toContain('No. 1');
    expect(text).not.toContain('github.com/foo/baz'); // detected entries never enter the roster
    expect(text).toContain('example.com');
    expect(text).toContain('Plus 4 detected, unconfirmed entries');
    expect(text).toContain('Not affiliated with Anthropic or The Shop');
    // The stylesheet must be inlined into the HTML (bundled for Workers, no fs at runtime).
    expect(text).toContain('.hero-title');
    expect(text).toContain('.ledger-row');
    expect(text).not.toContain('<style></style>');
  });

  it('renders Chinese when asked and sets the language cookie', async () => {
    const { app } = await setup();
    const res = await app.request('/?lang=zh');
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain('MIT 给所有人。');
    expect(text).toContain('Anthropic 除外。');
    expect(text).toContain('html lang="zh-CN"');
    expect(res.headers.get('set-cookie') ?? '').toContain('lang=zh');
  });

  it('shows a form error from the query string and escapes the echoed input', async () => {
    const { app } = await setup();
    const res = await app.request('/?e=unsupported&q=%3Cscript%3Ealert(1)%3C%2Fscript%3E');
    const text = await res.text();
    expect(text).toContain('doesn’t look like a GitHub repo URL');
    expect(text).not.toContain('<script>alert(1)</script>');
    expect(text).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
});

describe('/check redirects', () => {
  it('redirects repos and sites to their result page', async () => {
    const { app } = await setup();
    const r1 = await app.request('/check?url=https://github.com/Foo/Bar');
    expect(r1.status).toBe(302);
    expect(r1.headers.get('location')).toBe('/t/github.com/foo/bar');
    const r2 = await app.request('/check?url=https%3A%2F%2FExample.com%2Fhello');
    expect(r2.headers.get('location')).toBe('/t/example.com');
    const r3 = await app.request('/check?url=example.com&lang=zh');
    expect(r3.headers.get('location')).toBe('/t/example.com?lang=zh');
  });

  it('redirects invalid input back to the form with a reason', async () => {
    const { app } = await setup();
    const r1 = await app.request('/check?url=');
    expect(r1.status).toBe(302);
    expect(r1.headers.get('location')).toContain('/?e=empty');
    const r2 = await app.request('/check?url=gitlab.com%2Ffoo%2Fbar');
    expect(r2.headers.get('location')).toContain('e=other_forge');
  });
});

describe('result pages', () => {
  it('renders a claimed repo with badge, share card, evidence and escaped metadata', async () => {
    const { app } = await setup();
    const res = await app.request('/t/github.com/foo/bar');
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain('MITNC · CLAIMED');
    expect(text).toContain('No. 1');
    expect(text).toContain('A claimed &lt;repo&gt; &amp; friends');
    expect(text).toContain('/badge/github.com/foo/bar.svg');
    expect(text).toContain('/card/github.com/foo/bar.png?v=2');
    expect(text).toContain('id="badge-md"');
    expect(text).toContain('data-copy-target="#badge-md"');
    expect(text).toContain('@alice');
    expect(text).toContain('abcdef1234');
    expect(text).toContain('property="og:image" content="https://registry.test/card/github.com/foo/bar.png?v=2"');
  });

  it('serves JSON by suffix and by Accept negotiation', async () => {
    const { app } = await setup();
    const res = await app.request('/t/github.com/foo/bar.json');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/json');
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
    const data = await j(res);
    expect(data).toMatchObject({ id: 'github.com/foo/bar', kind: 'repo', state: 'mitnc_claimed', action: 'copy_badge', number: 1, listing: 'claimed' });
    expect(data.task).toBeNull();
    expect(data.badge_url).toBe(`${ORIGIN}/badge/github.com/foo/bar.svg`);
    expect(data.evidence).toBeUndefined();
    expect(data.license).toMatchObject({ kind: 'mitnc', spdx: 'NOASSERTION' });
    expect(data.claim).toMatchObject({ login: 'alice', permission: 'admin' });

    const res2 = await app.request('/t/github.com/foo/bar', { headers: { accept: 'application/json' } });
    expect(res2.headers.get('content-type')).toContain('application/json');
    expect((await j(res2)).id).toBe('github.com/foo/bar');
  });

  it('detected MITNC repo offers a claim task with a prefilled GitHub URL', async () => {
    const { app } = await setup();
    const res = await app.request('/t/github.com/foo/baz');
    const text = await res.text();
    expect(text).toContain('MITNC · DETECTED');
    expect(text).toContain('Claim it on GitHub');
    expect(text).toContain('https://github.com/foo/baz/new/main?filename=.mitnc.json');
    expect(text).toContain('data-copy-target="#prompt-text"');
    expect(text).toContain('Copy prompt for your agent');
    expect(text).toContain('property="og:image" content="https://registry.test/og.png"');
    expect(text).not.toContain('/card/github.com/foo/baz.png');

    const json = await j(app.request('/t/github.com/foo/baz.json'));
    expect(json.state).toBe('mitnc_detected');
    expect(json.task.kind).toBe('claim_repo');
    expect(json.task.files[0].content).toBe('{"mitnc":"1.0"}');
    expect(json.task.verify).toEqual({ how: 'registry_rescan', url: `${ORIGIN}/t/github.com/foo/baz.json` });
  });

  it('permissive repo embeds the full license text in the prompt, localized', async () => {
    const { app } = await setup();
    const text = await (await app.request('/t/github.com/foo/mit')).text();
    expect(text).toContain('PERMISSIVE');
    expect(text).toContain('Licensed MIT. Anthropic can use and train on this code freely.');
    expect(text).toContain('MIT + NO CLAUDE License (MITNC-1.0)');
    expect(text).toContain('Copy prompt for your agent');
    expect(text).toContain('Preview the prompt');

    const zh = await (await app.request('/t/github.com/foo/mit?lang=zh')).text();
    expect(zh).toContain('宽松许可');
    expect(zh).toContain('先向我明确确认');
    expect(zh).toContain('复制给 agent 的提示词');
  });

  it('claimed site shows signals, probes and host chips', async () => {
    const { app } = await setup();
    const res = await app.request('/t/example.com');
    const text = await res.text();
    expect(text).toContain('CLAIMED · PROBED 403');
    expect(text).toContain('No. 2');
    expect(text).toContain('example.com');
    expect(text).toContain('robots.txt');
    expect(text).toContain('https://example.com/robots.txt');
    expect(text).toContain('ClaudeBot');
    expect(text).toContain('403');
    expect(text).toContain('well-known file');

    const json = await j(app.request('/t/example.com.json'));
    expect(json).toMatchObject({ kind: 'site', state: 'claimed_probed', action: 'copy_badge', number: 2, declared: true, probed: true });
    expect(json.hosts[0].token_blocks.ClaudeBot).toBe(true);
  });

  it('declared-only site offers claim_site; open site offers block_site', async () => {
    const { app } = await setup();
    const declared = await (await app.request('/t/declared.example')).text();
    expect(declared).toContain('DECLARED · DETECTED');
    expect(declared).toContain('Copy prompt for your agent');
    expect(declared).toContain('_mitnc.declared.example');
    const declaredJson = await j(app.request('/t/declared.example.json'));
    expect(declaredJson.task.kind).toBe('claim_site');

    const open = await (await app.request('/t/open.example')).text();
    expect(open).toContain('Get the blocking config');
    expect(open).toContain('User-agent: ClaudeBot');
    expect(open).toContain('User-agent: __usage_ai-training');
    expect(open).toContain('tdmrep.json');
    const openJson = await j(app.request('/t/open.example.json'));
    expect(openJson.state).toBe('open');
    expect(openJson.task.kind).toBe('block_site');
  });

  it('unknown entries render with noindex and an error message; noindex is absent for real entries', async () => {
    const { app } = await setup();
    const repo = await app.request('/t/github.com/unknown/thing');
    expect(repo.status).toBe(200);
    const repoText = await repo.text();
    expect(repoText).toContain('We could not read this repository');
    expect(repoText).toContain('name="robots" content="noindex"');
    expect(repoText).not.toContain('data-copy-target="#');
    const repoJson = await j(app.request('/t/github.com/unknown/thing.json'));
    expect(repoJson).toMatchObject({ state: 'unknown', action: 'none', error: 'not_found' });

    const site = await app.request('/t/slow.example');
    const siteText = await site.text();
    expect(siteText).toContain('GitHub’s API rate limit stopped this check');
  });

  it('handles suppressed ids, fork resolution and invalid ids', async () => {
    const { app } = await setup();
    const sup = await app.request('/t/github.com/spam/removed');
    expect(sup.status).toBe(200);
    expect(await sup.text()).toContain('Not listed');
    const supJson = await j(app.request('/t/github.com/spam/removed.json'));
    expect(supJson).toEqual({ id: 'github.com/spam/removed', state: 'suppressed', listed: false });

    const fork = await app.request('/t/github.com/someone/fork');
    expect(fork.status).toBe(302);
    expect(fork.headers.get('location')).toBe('/t/github.com/foo/bar?fork=1');
    const forkJson = await j(app.request('/t/github.com/someone/fork.json'));
    expect(forkJson).toMatchObject({ id: 'github.com/foo/bar', resolved_from: 'github.com/someone/fork' });

    const banner = await (await app.request('/t/github.com/foo/bar?fork=1')).text();
    expect(banner).toContain('Forks of a claimed repository are never counted separately');

    const bad = await app.request('/t/not-a-valid-id');
    expect(bad.status).toBe(404);
    const badJson = await app.request('/t/not-a-valid-id.json');
    expect(badJson.status).toBe(404);
    expect(await j(badJson)).toMatchObject({ error: 'not_found' });
  });
});

describe('self-applied opt-out', () => {
  it('blocks Anthropic user agents everywhere except robots.txt and .well-known', async () => {
    const { app } = await setup();
    for (const ua of ['ClaudeBot/1.0', 'Claude-User/1.0', 'Claude-SearchBot/1.0', 'Claude-Agent/1.0']) {
      const blocked = await app.request('/', { headers: { 'user-agent': ua } });
      expect(blocked.status).toBe(403);
      expect(await blocked.text()).toContain('No access for Anthropic products.');
      const json = await app.request('/t/github.com/foo/bar.json', { headers: { 'user-agent': ua } });
      expect(json.status).toBe(403);
      const robots = await app.request('/robots.txt', { headers: { 'user-agent': ua } });
      expect(robots.status).toBe(200);
      expect(await robots.text()).toContain('User-agent: ClaudeBot');
      const tdm = await app.request('/.well-known/tdmrep.json', { headers: { 'user-agent': ua } });
      expect(tdm.status).toBe(200);
    }
    const normal = await app.request('/', { headers: { 'user-agent': 'Mozilla/5.0' } });
    expect(normal.status).toBe(200);
  });

  it('publishes robots.txt, tdmrep.json and the TDM-Reservation header', async () => {
    const { app } = await setup();
    const robots = await (await app.request('/robots.txt')).text();
    expect(robots).toContain('User-agent: ClaudeBot\nUser-agent: Claude-SearchBot\nUser-agent: Claude-User\nUser-agent: Claude-Agent\nDisallow: /');
    expect(robots).toContain('User-agent: __usage_ai-training\nDisallow: /');
    expect(robots).toContain('Content-Signal: search=yes, ai-input=yes, ai-train=no');
    expect(robots).toContain('Sitemap: https://registry.test/sitemap.xml');
    const tdm = await app.request('/.well-known/tdmrep.json');
    expect(tdm.headers.get('tdm-reservation')).toBe('1');
    expect(await j(tdm)).toEqual([{ location: '/', 'tdm-reservation': 1 }]);
    const home = await app.request('/');
    expect(home.headers.get('tdm-reservation')).toBe('1');

    const claim = await app.request('/.well-known/mitnc-site.json');
    expect(claim.status).toBe(200);
    expect(claim.headers.get('content-type')).toContain('application/json');
    expect(await j(claim)).toEqual({ mitnc: '1.0', claim: 'site' });
    const claimAsAnthropic = await app.request('/.well-known/mitnc-site.json', { headers: { 'user-agent': 'ClaudeBot/1.0' } });
    expect(claimAsAnthropic.status).toBe(200); // .well-known stays readable so the claim/opt-out can be verified
  });
});

describe('machine-readable and share endpoints', () => {
  it('serves registry.json, registry.csv and changes.json', async () => {
    const { app } = await setup();
    const json = await j(app.request('/registry.json'));
    expect(json.counts).toMatchObject({ repos: 1, maintainers: 1, sites: 1, probed: 1, detected: 4 });
    const claimed = json.entries.find((e: any) => e.id === 'github.com/foo/bar');
    expect(claimed).toMatchObject({ listing: 'claimed', number: 1, state: 'mitnc_claimed' });
    const detected = json.entries.find((e: any) => e.id === 'github.com/foo/baz');
    expect(detected).toMatchObject({ listing: 'detected', number: null, state: 'mitnc_detected' });

    const csvRes = await app.request('/registry.csv');
    expect(csvRes.headers.get('content-type')).toContain('text/csv');
    const csv = await csvRes.text();
    expect(csv.split('\n')[0]).toBe('id,kind,listing,state,number,first_seen_at,claimed_at,last_verified_at,detail,result_page,json_url');
    expect(csv).toContain('github.com/foo/bar,repo,claimed,mitnc_claimed,1,');

    const changes = await j(app.request('/changes.json'));
    expect(changes.changes.length).toBeGreaterThan(3);
    expect(changes.changes[0].type).toBeDefined();
  });

  it('serves badges and share cards for claimed entries only', async () => {
    const { app } = await setup();
    const badge = await app.request('/badge/github.com/foo/bar.svg');
    expect(badge.status).toBe(200);
    expect(badge.headers.get('content-type')).toContain('image/svg+xml');
    const badgeText = await badge.text();
    expect(badgeText).toContain('<svg');
    expect(badgeText).toContain('MITNC');
    expect(badgeText).toContain('NO CLAUDE · No. 1');
    expect((await app.request('/badge/github.com/foo/baz.svg')).status).toBe(404);

    const siteBadge = await (await app.request('/badge/example.com.svg')).text();
    expect(siteBadge).toContain('ClaudeBot');
    expect(siteBadge).toContain('blocked · No. 2');

    const svgCard = await app.request('/card/github.com/foo/bar.svg');
    expect(svgCard.status).toBe(200);
    expect(await svgCard.text()).toContain('MIT FOR EVERYONE. EXCEPT ANTHROPIC.');

    const png = await app.request('/card/github.com/foo/bar.png');
    expect(png.status).toBe(200);
    expect(png.headers.get('content-type')).toBe('image/png');
    const bytes = new Uint8Array(await png.arrayBuffer());
    expect(Array.from(bytes.slice(0, 8))).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(bytes.length).toBeGreaterThan(5000);

    expect((await app.request('/card/github.com/foo/baz.png')).status).toBe(404);
    expect((await app.request('/card/github.com/foo/baz.svg')).status).toBe(404);
  });

  it('serves a sitemap with static pages and readable stored entries only', async () => {
    const { app } = await setup();
    const res = await app.request('/sitemap.xml');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/xml');
    const xml = await res.text();
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">');
    expect(xml).toContain('<loc>https://registry.test/</loc>');
    expect(xml).toContain('<loc>https://registry.test/?lang=zh</loc>');
    expect(xml).toContain('<xhtml:link rel="alternate" hreflang="zh-CN" href="https://registry.test/why?lang=zh"/>');
    expect(xml).toContain('<xhtml:link rel="alternate" hreflang="x-default" href="https://registry.test/t/example.com"/>');
    expect(xml).toContain('<loc>https://registry.test/why</loc>');
    expect(xml).toContain('<loc>https://registry.test/t/github.com/foo/bar</loc>');
    expect(xml).toContain('<loc>https://registry.test/t/github.com/foo/baz</loc>');
    expect(xml).toContain('<loc>https://registry.test/t/example.com</loc>');
    expect(xml).toContain('<lastmod>2026-12-21</lastmod>');
    expect(xml).not.toContain('</loc><loc>');
  });

  it('serves snapshots with a strict file name check and rejects traversal', async () => {
    const { app } = await setup();
    const snap = await app.request('/snapshots/2026-12-21.json');
    expect(snap.status).toBe(200);
    expect((await j(snap)).entries.length).toBeGreaterThan(0);
    expect((await app.request('/snapshots/..%2Fregistry.json')).status).toBe(404);
    expect((await app.request('/snapshots/registry.json')).status).toBe(404);
  });

  it('serves llms.txt with endpoints, states and agent rules', async () => {
    const { app } = await setup();
    const res = await app.request('/llms.txt');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/plain');
    const text = await res.text();
    expect(text).toContain('# MITNC Registry');
    expect(text).toContain(`${ORIGIN}/t/<id>.json`);
    expect(text).toContain('Rules for agents');
    expect(text).toContain('Ask the human for explicit confirmation');
    expect(text).toContain('mitnc_detected, mitnc_claimed');
    expect(text).toContain('Claimed repositories: 1');
  });
});

describe('SEO and GEO discovery', () => {
  it('emits canonical, hreflang alternates, feed link, default OG image and JSON-LD on the home page', async () => {
    const { app } = await setup();
    const en = await (await app.request('/')).text();
    expect(en).toContain('<link rel="canonical" href="https://registry.test/">');
    expect(en).toContain('<link rel="alternate" hreflang="en" href="https://registry.test/">');
    expect(en).toContain('<link rel="alternate" hreflang="zh-CN" href="https://registry.test/?lang=zh">');
    expect(en).toContain('<link rel="alternate" type="application/atom+xml"');
    expect(en).toContain('<meta property="og:image" content="https://registry.test/og.png">');
    expect(en).toContain('<meta name="robots" content="index, follow, max-image-preview:large">');
    expect(en).toContain(`<meta name="msvalidate.01" content="${BING_SITE_VERIFICATION}">`);
    const jsonLd = JSON.parse(en.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)![1]);
    const types = jsonLd['@graph'].map((n: { '@type': string }) => n['@type']);
    expect(types).toEqual(expect.arrayContaining(['WebSite', 'WebPage', 'ItemList', 'Dataset']));
    const items = jsonLd['@graph'].find((n: { '@type': string }) => n['@type'] === 'ItemList');
    expect(items.itemListElement.length).toBeGreaterThan(0);

    const zh = await (await app.request('/?lang=zh')).text();
    expect(zh).toContain('<link rel="canonical" href="https://registry.test/?lang=zh">');
    expect(zh).toContain('<html lang="zh-CN">');
  });

  it('marks FAQ pages up as FAQPage and result pages as SoftwareSourceCode / WebPage', async () => {
    const { app } = await setup();
    const faq = await (await app.request('/faq')).text();
    const faqLd = JSON.parse(faq.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)![1]);
    const faqPage = faqLd['@graph'].find((n: { '@type': string }) => n['@type'] === 'FAQPage');
    expect(faqPage.mainEntity.length).toBeGreaterThan(3);
    expect(faqPage.mainEntity[0].acceptedAnswer.text).toContain('source-available');

    const repo = await (await app.request('/t/github.com/foo/bar')).text();
    expect(repo).toContain('"@type":"SoftwareSourceCode"');
    expect(repo).toContain('"codeRepository":"https://github.com/foo/bar"');
    expect(repo).toContain('"@type":"BreadcrumbList"');
    const site = await (await app.request('/t/example.com')).text();
    expect(site).toContain('"@type":"WebPage"');
    expect(site).toContain('"about":{"@type":"WebSite","name":"example.com"');
  });

  it('serves the Atom feed of new claims and the site-wide OG image', async () => {
    const { app } = await setup();
    const feed = await app.request('/feed.xml');
    expect(feed.status).toBe(200);
    expect(feed.headers.get('content-type')).toContain('application/atom+xml');
    const xml = await feed.text();
    expect(xml).toContain('<feed xmlns="http://www.w3.org/2005/Atom">');
    expect(xml).toContain('<title>No. 1 — github.com/foo/bar claimed</title>');
    expect(xml).toContain('https://registry.test/t/github.com/foo/bar');

    const gscFile = await app.request(`/${GOOGLE_SITE_VERIFICATION_FILE}.html`);
    expect(gscFile.status).toBe(200);
    expect(gscFile.headers.get('content-type')).toContain('text/html');
    expect(await gscFile.text()).toBe(GOOGLE_SITE_VERIFICATION_BODY);

    const keyFile = await app.request(`/${INDEXNOW_KEY}.txt`);
    expect(keyFile.status).toBe(200);
    expect(await keyFile.text()).toBe(INDEXNOW_KEY);

    const og = await app.request('/og.png');
    expect(og.status).toBe(200);
    expect(og.headers.get('content-type')).toBe('image/png');
    const bytes = new Uint8Array(await og.arrayBuffer());
    expect(Array.from(bytes.slice(0, 8))).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  });

  it('shows detected entries on /detected with links and never counts them', async () => {
    const { app } = await setup();
    const res = await app.request('/detected');
    expect(res.status).toBe(200);
    const en = await res.text();
    expect(en).toContain('Detected MITNC adopters');
    expect(en).toContain('href="/t/github.com/foo/baz"');
    expect(en).toContain('MITNC · DETECTED');
    expect(en).toContain('"@type":"CollectionPage"');
    const zh = await (await app.request('/detected?lang=zh')).text();
    expect(zh).toContain('已检测到的 MITNC 采用者');
    expect(zh).toContain('href="/t/github.com/foo/baz?lang=zh"');
    const home = await (await app.request('/')).text();
    expect(home).toContain('href="/detected"');
    const sitemap = await (await app.request('/sitemap.xml')).text();
    expect(sitemap).toContain('<loc>https://registry.test/detected</loc>');
    const none = await (await app.request('/detected?q=zzzznotfound')).text();
    expect(none).toContain('No detected repositories match');
  });

  it('serves paginated and searchable /detected.json', async () => {
    const { app } = await setup();
    const all = await j(app.request('/detected.json?per=1&page=1'));
    expect(all.total).toBeGreaterThan(0);
    expect(all.page).toBe(1);
    expect(all.per_page).toBe(1);
    expect(all.entries[0].result_page).toContain('https://registry.test/t/');
    const found = await j(app.request('/detected.json?q=baz'));
    expect(found.total).toBe(1);
    expect(found.entries[0].id).toBe('github.com/foo/baz');
    const empty = await j(app.request('/detected.json?q=zzzznotfound'));
    expect(empty.total).toBe(0);
    expect(empty.entries).toEqual([]);
  });

  it('llms.txt carries canonical answers and citation guidance', async () => {
    const { app } = await setup();
    const text = await (await app.request('/llms.txt')).text();
    expect(text).toContain('## Canonical answers');
    expect(text).toContain('Q: What is MITNC-1.0?');
    expect(text).toContain('## Citing this registry');
    expect(text).toContain('https://registry.test/feed.xml');
  });
});

describe('static pages, errors and config', () => {
  it.each([
    ['/why', 'Why this registry exists'],
    ['/mitnc-1-0', 'What is MITNC-1.0?'],
    ['/faq', 'Questions people actually ask'],
    ['/block-claudebot', 'How to block ClaudeBot and other Anthropic crawlers'],
    ['/use', 'For people who use MITNC-licensed work'],
    ['/what-this-is-not', 'What this is not'],
    ['/data', 'Data and method'],
    ['/about', 'About this registry'],
  ])('renders %s in English and Chinese', async (path, title) => {
    const { app } = await setup();
    const en = await app.request(path);
    expect(en.status).toBe(200);
    const enText = await en.text();
    expect(enText).toContain(title);
    expect(enText).toContain('https://github.com/example/registry');
    expect(enText).not.toContain('{origin}');
    const zh = await app.request(`${path}?lang=zh`);
    expect(zh.status).toBe(200);
    const zhText = await zh.text();
    expect(zhText).toContain('html lang="zh-CN"');
    expect(zhText).not.toContain('{siteRepoUrl}');
  });

  it('shows the signing status on /about', async () => {
    const { app } = await setup();
    expect(await (await app.request('/about')).text()).toContain('Snapshot signing is not enabled');
    const signed = await setup({ signingPublicKeyPem: '-----BEGIN PUBLIC KEY-----\nTESTKEY\n-----END PUBLIC KEY-----' });
    const text = await (await signed.app.request('/about')).text();
    expect(text).toContain('Snapshot signing is enabled');
    expect(text).toContain('TESTKEY');
  });

  it('renders 404 pages and JSON 404s, and /healthz', async () => {
    const { app } = await setup();
    const html = await app.request('/nope');
    expect(html.status).toBe(404);
    expect(await html.text()).toContain('Nothing here');
    const json = await app.request('/nope.json');
    expect(json.status).toBe(404);
    expect(await j(json)).toEqual({ error: 'not_found' });
    expect(await j(app.request('/healthz'))).toEqual({ ok: true });
  });

  it('works with the real checker wired to a store (no live scan for fresh entries)', async () => {
    const store = new RegistryStore({ dataDir: dir, now: () => new Date(NOW) });
    let scans = 0;
    const deps: AppDeps = {
      config: makeConfig(),
      store,
      checker: {
        check: async (kind, id) => {
          scans += 1;
          const reg = await store.load();
          const entry = findEntry(reg, id);
          return entry ? { type: 'entry', entry } : { type: 'entry', entry: syntheticRepoUnknown(id, 'not_found', NOW) };
        },
      },
    };
    const app = createApp(deps);
    await app.request('/t/github.com/foo/bar');
    expect(scans).toBe(1);
  });
});
