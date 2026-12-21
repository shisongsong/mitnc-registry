/**
 * Writes a clearly-labelled demo registry into DATA_DIR (default ./data-demo)
 * for local previews and screenshots. Never run with DATA_DIR=./data.
 * All ids use the reserved .example TLD or invented owners and are NOT real claims.
 */
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  emptyRegistry,
  recordRepoScan,
  recordSiteScan,
  type HostEvidence,
  type RegistryFile,
  type RepoEntry,
  type RepoFacts,
  type RepoScanResult,
  type SiteEntry,
  type SiteScanResult,
} from '../src/lib/registry';
import { RegistryStore } from '../src/lib/store';

const DATA_DIR = resolve(process.env.DATA_DIR ?? `${process.cwd()}/data-demo`);

function at(day: number, time: string): string {
  return `2026-12-${String(day).padStart(2, '0')}T${time}Z`;
}

function repoFacts(over: Partial<RepoFacts>): RepoFacts {
  return {
    owner: 'demo',
    name: 'repo',
    default_branch: 'main',
    description: null,
    stars: 0,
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

function repo(id: string, owner: string, name: string, over: Partial<RepoFacts>, now: string): RepoScanResult {
  return { ok: true, id, facts: repoFacts({ owner, name, ...over }) };
}

function claim(login: string, commit: string, committedAt: string, permission: 'admin' | 'write' = 'admin') {
  return { login, commit, committed_at: committedAt, permission, method: 'commit' as const };
}

const MITNC = {
  license_kind: 'mitnc' as const,
  license_spdx: 'NOASSERTION',
  mitnc_status: 'exact' as const,
  mitnc_hash: 'c0a1f4c1b7d7a0b2f0d5a4c53a3d4a6e54b8c2f1a0d9e7c6b5a4f3e2d1c0b9a8',
  mitnc_features: ['mit + no claude license (mitnc-1.0)', 'mitnc-1.0', 'no claude exclusion and reservation of rights', 'excluded party', 'no license, permission, or right of any kind', 'article 4(3) of eu directive'],
};

function tokenBlocks(over: Partial<Record<'ClaudeBot' | 'Claude-SearchBot' | 'Claude-User' | 'Claude-Agent', boolean>> = {}) {
  return { ClaudeBot: false, 'Claude-SearchBot': false, 'Claude-User': false, 'Claude-Agent': false, ...over };
}

function hostEvidence(host: string, over: Partial<HostEvidence>, now: string): HostEvidence {
  return {
    host,
    checked_at: now,
    unreadable: false,
    robots_status: 200,
    robots_sha256: '6d1f0c6b9b2a4c1e8f7a3d5b0c9e2f4a7b1d3c6e9f0a2b5d8c1e4f7a0b3d6c9e',
    token_blocks: tokenBlocks(),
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

async function main(): Promise<void> {
  if (DATA_DIR.endsWith('/data') || DATA_DIR.endsWith('/data/')) {
    console.error('Refusing to write demo data into the real ./data directory. Set DATA_DIR to something like ./data-demo.');
    process.exit(1);
  }
  const reg: RegistryFile = emptyRegistry(at(19, '10:00:00'));
  const t0 = at(19, '10:00:00');

  // Claimed repositories ------------------------------------------------------
  recordRepoScan(
    reg,
    repo(
      'github.com/ferrous-ring/quiet-cache',
      'ferrous-ring',
      'quiet-cache',
      {
        ...MITNC,
        description: 'Single-file caching layer for Node services. MIT for everyone — except Anthropic.',
        stars: 2430,
        homepage: 'https://quiet-cache.example',
        claim: claim('holloway', '9f3c2a1b8e7d6c5b4a3928170f1e2d3c4b5a6f70', at(19, '18:04:00')),
      },
      t0,
    ),
    t0,
  );
  recordRepoScan(
    reg,
    repo(
      'github.com/orchard-labs/tidepool',
      'orchard-labs',
      'tidepool',
      {
        ...MITNC,
        description: 'Deterministic fixtures for Postgres integration tests.',
        stars: 412,
        claim: claim('mei-lin', '4a7d2c9e1f0b3a6c8d5e7f9a2b4c6d8e0f1a3b5c', at(20, '02:11:00'), 'write'),
      },
      t0,
    ),
    t0,
  );
  recordRepoScan(
    reg,
    repo(
      'github.com/paper-lantern/solstice',
      'paper-lantern',
      'solstice',
      {
        ...MITNC,
        description: 'Static-site search in 6 kB, no build step.',
        stars: 88,
        claim: claim('rowan', '1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c', at(20, '09:40:00')),
      },
      t0,
    ),
    t0,
  );

  // Claimed sites -------------------------------------------------------------
  const s1 = at(20, '11:15:00');
  recordSiteScan(
    reg,
    {
      ok: true,
      id: 'quiet-cache.example',
      hosts: [
        hostEvidence(
          'quiet-cache.example',
          {
            token_blocks: tokenBlocks({ ClaudeBot: true, 'Claude-SearchBot': true, 'Claude-User': true, 'Claude-Agent': true }),
            shared_training_blocked: true,
            content_signal: { search: 'no', 'ai-input': 'no', 'ai-train': 'no' },
            tdm_json_reserved: true,
            tdm_header: true,
            claim_wellknown: true,
            probe_claudebot: 403,
            declared: true,
            probed: true,
          },
          s1,
        ),
      ],
    } satisfies SiteScanResult,
    s1,
  );
  const s2 = at(20, '16:30:00');
  recordSiteScan(
    reg,
    {
      ok: true,
      id: 'tidepool.example',
      hosts: [
        hostEvidence(
          'tidepool.example',
          {
            token_blocks: tokenBlocks({ ClaudeBot: true }),
            shared_training_blocked: true,
            claim_dns: true,
            probe_claudebot: 200,
            declared: true,
            probed: false,
          },
          s2,
        ),
      ],
    } satisfies SiteScanResult,
    s2,
  );
  const s3 = at(21, '07:45:00');
  recordSiteScan(
    reg,
    {
      ok: true,
      id: 'lichen.example',
      hosts: [
        hostEvidence(
          'lichen.example',
          {
            token_blocks: tokenBlocks({ ClaudeBot: true, 'Claude-User': true }),
            claim_wellknown: true,
            probe_claudebot: 403,
            declared: true,
            probed: true,
          },
          s3,
        ),
        hostEvidence(
          'docs.lichen.example',
          {
            token_blocks: tokenBlocks({ ClaudeBot: true }),
            claim_wellknown: false,
            declared: true,
            probed: true,
            probe_claudebot: 403,
          },
          s3,
        ),
      ],
    } satisfies SiteScanResult,
    s3,
  );

  // Detected, unclaimed entries -----------------------------------------------
  const d1 = at(21, '08:10:00');
  recordRepoScan(reg, repo('github.com/moss-and-fern/lichen', 'moss-and-fern', 'lichen', { ...MITNC, description: 'A tiny status page for homelabs.', stars: 37 }, d1), d1);
  recordRepoScan(
    reg,
    repo(
      'github.com/ferrous-ring/ringbuf',
      'ferrous-ring',
      'ringbuf',
      { description: 'Lock-free ring buffer in 200 lines of TypeScript.', stars: 906 },
      d1,
    ),
    d1,
  );
  recordRepoScan(
    reg,
    repo('github.com/paper-lantern/newt', 'paper-lantern', 'newt', { description: 'Scratchpad repo, no license yet.', stars: 3, license_kind: 'none', license_spdx: null, license_path: null }, d1),
    d1,
  );
  recordRepoScan(
    reg,
    repo(
      'github.com/orchard-labs/legacy-etl',
      'orchard-labs',
      'legacy-etl',
      { description: 'Nightly CSV exports to the warehouse (GPL-3.0).', stars: 54, license_kind: 'other', license_spdx: 'GPL-3.0' },
      d1,
    ),
    d1,
  );
  recordRepoScan(
    reg,
    repo(
      'github.com/ferrous-ring/old-cli',
      'ferrous-ring',
      'old-cli',
      { ...MITNC, description: 'Deprecated CLI, archived in 2025.', stars: 120, archived: true },
      d1,
    ),
    d1,
  );
  recordRepoScan(reg, { ok: false, id: 'github.com/ghost/vanished', reason: 'not_found' }, d1);
  // A stored fork entry whose upstream is claimed renders as fork_of_claimed.
  reg.entries.push({
    ...repoFacts({
      ...MITNC,
      owner: 'someone',
      name: 'quiet-cache',
      description: 'My fork of quiet-cache',
      fork: true,
      parent: 'github.com/ferrous-ring/quiet-cache',
    }),
    id: 'github.com/someone/quiet-cache',
    kind: 'repo',
    listing: 'detected',
    first_seen_at: d1,
    last_verified_at: d1,
    readable: true,
  } as RepoEntry);

  // Detected sites ------------------------------------------------------------
  const d2 = at(21, '08:40:00');
  recordSiteScan(
    reg,
    {
      ok: true,
      id: 'declared.example',
      hosts: [hostEvidence('declared.example', { token_blocks: tokenBlocks({ ClaudeBot: true, 'Claude-SearchBot': true, 'Claude-User': true }), shared_training_blocked: true, declared: true }, d2)],
    },
    d2,
  );
  recordSiteScan(reg, { ok: true, id: 'open.example', hosts: [hostEvidence('open.example', {}, d2)] }, d2);
  recordSiteScan(
    reg,
    {
      ok: true,
      id: 'down.example',
      hosts: [hostEvidence('down.example', { unreadable: true, unreadable_reason: 'blocked', robots_status: 403, declared: false }, d2)],
    },
    d2,
  );

  reg.suppressed.push('github.com/spam/removed');
  reg.updated_at = at(21, '09:30:00');

  await mkdir(DATA_DIR, { recursive: true });
  const store = new RegistryStore({ dataDir: DATA_DIR });
  await store.update((draft) => {
    Object.assign(draft, reg);
  });
  const counts = reg.entries.reduce(
    (acc, e) => {
      if (e.listing === 'claimed') acc.claimed += 1;
      else acc.detected += 1;
      return acc;
    },
    { claimed: 0, detected: 0 },
  );
  console.log(`Demo registry written to ${DATA_DIR}: ${counts.claimed} claimed, ${counts.detected} detected (all demo data, .example hosts).`);
  console.log(`Preview: DATA_DIR=${DATA_DIR} FRESHNESS_MS=999999999999 PORT=8787 pnpm start`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
