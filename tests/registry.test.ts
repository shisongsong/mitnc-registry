import { describe, expect, it } from 'vitest';
import { computeCounts, emptyRegistry, recordRepoScan, recordSiteScan, suppressEntry, type HostEvidence, type RepoFacts, type RepoScanResult, type SiteEntry, type SiteScanResult } from '../src/lib/registry';
import { deriveRepoState, deriveSiteState } from '../src/lib/states';

const NOW = '2026-12-21T10:00:00.000Z';

function repoFacts(over: Partial<RepoFacts> = {}): RepoFacts {
  return {
    owner: 'foo',
    name: 'bar',
    default_branch: 'main',
    description: null,
    stars: 5,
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

function repoResult(id = 'github.com/foo/bar', over: Partial<RepoFacts> = {}): RepoScanResult {
  return { ok: true, id, facts: repoFacts(over) };
}

const MITNC_FACTS: Partial<RepoFacts> = {
  license_kind: 'mitnc',
  license_spdx: 'NOASSERTION',
  mitnc_status: 'exact',
  mitnc_hash: 'abc',
  mitnc_features: ['mitnc-1.0'],
};

function hostEvidence(over: Partial<HostEvidence> = {}): HostEvidence {
  return {
    host: 'example.com',
    checked_at: NOW,
    unreadable: false,
    robots_status: 200,
    robots_sha256: 'h',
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

function siteResult(hosts: HostEvidence[] = [hostEvidence()], id = 'example.com'): SiteScanResult {
  return { ok: true, id, hosts };
}

describe('recordRepoScan + deriveRepoState', () => {
  it('records detected repos without numbers and counts nothing', () => {
    const reg = emptyRegistry(NOW);
    const out = recordRepoScan(reg, repoResult(), NOW) as { entry?: any };
    expect(out.entry.listing).toBe('detected');
    expect(out.entry.number).toBeUndefined();
    expect(deriveRepoState(out.entry, reg)).toEqual({ state: 'permissive', action: 'switch' });
    expect(reg.changes.at(-1)).toMatchObject({ type: 'detected' });
    expect(computeCounts(reg)).toMatchObject({ repos: 0, maintainers: 0, detected: 1 });
  });

  it('assigns a number and claimed_at when a MITNC repo has a valid claim', () => {
    const reg = emptyRegistry(NOW);
    const claim = { login: 'foo', commit: 'abc123', committed_at: '2026-12-20T08:00:00.000Z', permission: 'admin' as const, method: 'commit' as const };
    const out = recordRepoScan(reg, repoResult('github.com/foo/bar', { ...MITNC_FACTS, claim }), NOW) as { entry?: any };
    expect(out.entry.listing).toBe('claimed');
    expect(out.entry.number).toBe(1);
    expect(out.entry.claimed_at).toBe('2026-12-20T08:00:00.000Z');
    expect(reg.next_number).toBe(2);
    expect(computeCounts(reg)).toMatchObject({ repos: 1, maintainers: 1 });
    expect(reg.changes.at(-1)).toMatchObject({ type: 'claimed', number: 1 });
  });

  it('MITNC without claim stays detected and claimable', () => {
    const reg = emptyRegistry(NOW);
    const out = recordRepoScan(reg, repoResult('github.com/foo/bar', MITNC_FACTS), NOW) as { entry?: any };
    expect(out.entry.listing).toBe('detected');
    expect(deriveRepoState(out.entry, reg)).toEqual({ state: 'mitnc_detected', action: 'claim_repo' });
  });

  it('NEAR mitnc text is never claimed even with a claim', () => {
    const reg = emptyRegistry(NOW);
    const claim = { login: 'foo', commit: 'abc', committed_at: null, permission: 'admin' as const, method: 'commit' as const };
    const out = recordRepoScan(reg, repoResult('github.com/foo/bar', { license_kind: 'other', mitnc_status: 'near', claim }), NOW) as { entry?: any };
    expect(out.entry.listing).toBe('detected');
    expect(deriveRepoState(out.entry, reg)).toEqual({ state: 'other_license', action: 'switch' });
  });

  it('locks a claimed repo when proof drifts, then clears drift on recovery', () => {
    const reg = emptyRegistry(NOW);
    const claim = { login: 'foo', commit: 'abc', committed_at: null, permission: 'admin' as const, method: 'commit' as const };
    recordRepoScan(reg, repoResult('github.com/foo/bar', { ...MITNC_FACTS, claim }), NOW);
    const drifted = recordRepoScan(reg, repoResult('github.com/foo/bar', MITNC_FACTS), NOW) as { entry?: any };
    expect(drifted.entry.listing).toBe('claimed');
    expect(drifted.entry.number).toBe(1);
    expect(drifted.entry.claim).toMatchObject({ login: 'foo' });
    expect(drifted.entry.drift.reasons).toEqual(['claim']);
    expect(reg.changes.at(-1)).toMatchObject({ type: 'claimed' });
    const recovered = recordRepoScan(reg, repoResult('github.com/foo/bar', { ...MITNC_FACTS, claim }), NOW) as { entry?: any };
    expect(recovered.entry.listing).toBe('claimed');
    expect(recovered.entry.number).toBe(1);
    expect(recovered.entry.drift).toBeUndefined();
    expect(reg.next_number).toBe(2);
  });

  it('keeps existing data on transient scan errors and handles not_found positively', () => {
    const reg = emptyRegistry(NOW);
    const claim = { login: 'foo', commit: 'abc', committed_at: null, permission: 'admin' as const, method: 'commit' as const };
    recordRepoScan(reg, repoResult('github.com/foo/bar', { ...MITNC_FACTS, claim }), NOW);
    const err = recordRepoScan(reg, { ok: false, id: 'github.com/foo/bar', reason: 'rate_limited' }, NOW);
    expect(err.error).toBe('rate_limited');
    expect(reg.entries[0]?.listing).toBe('claimed');
    const missing = recordRepoScan(reg, { ok: false, id: 'github.com/foo/bar', reason: 'not_found' }, NOW) as { entry?: any };
    expect(missing.entry.readable).toBe(false);
    expect(missing.entry.listing).toBe('claimed');
    expect(missing.entry.number).toBe(1);
    expect(missing.entry.drift.reasons).toEqual(['not_found']);
    expect(deriveRepoState(missing.entry, reg)).toEqual({ state: 'unknown', action: 'none' });
    expect(computeCounts(reg).repos).toBe(1);
  });

  it('folds forks of a claimed upstream and removes previously stored fork entries', () => {
    const reg = emptyRegistry(NOW);
    const claim = { login: 'foo', commit: 'abc', committed_at: null, permission: 'admin' as const, method: 'commit' as const };
    recordRepoScan(reg, repoResult('github.com/foo/bar', { ...MITNC_FACTS, claim }), NOW);
    const forkStandalone = recordRepoScan(reg, repoResult('github.com/baz/bar', { ...MITNC_FACTS, claim, fork: true, parent: 'github.com/foo/bar' }), NOW);
    expect(forkStandalone.resolvedTo).toBe('github.com/foo/bar');
    expect(reg.entries.find((e) => e.id === 'github.com/baz/bar')).toBeUndefined();
  });

  it('fork with an unclaimed parent is an independent, claimable entry', () => {
    const reg = emptyRegistry(NOW);
    const claim = { login: 'baz', commit: 'abc', committed_at: null, permission: 'admin' as const, method: 'commit' as const };
    recordRepoScan(reg, repoResult('github.com/foo/bar', MITNC_FACTS), NOW);
    const out = recordRepoScan(reg, repoResult('github.com/baz/bar', { ...MITNC_FACTS, claim, fork: true, parent: 'github.com/foo/bar' }), NOW) as { entry?: any };
    expect(out.entry.listing).toBe('claimed');
    expect(out.entry.number).toBe(1);
  });

  it('suppressed ids are never recorded again', () => {
    const reg = emptyRegistry(NOW);
    recordRepoScan(reg, repoResult(), NOW);
    expect(suppressEntry(reg, 'github.com/foo/bar', NOW)).toBe(true);
    expect(reg.entries).toHaveLength(0);
    expect(reg.suppressed).toContain('github.com/foo/bar');
    expect(recordRepoScan(reg, repoResult(), NOW)).toEqual({ suppressed: true });
    expect(reg.entries).toHaveLength(0);
  });

  it('derives archived/no_license/other states', () => {
    const reg = emptyRegistry(NOW);
    const archived = recordRepoScan(reg, repoResult('github.com/a/arch', { archived: true, ...MITNC_FACTS }), NOW) as { entry?: any };
    expect(deriveRepoState(archived.entry, reg)).toEqual({ state: 'archived', action: 'none' });
    const none = recordRepoScan(reg, repoResult('github.com/a/none', { license_kind: 'none', license_spdx: null }), NOW) as { entry?: any };
    expect(deriveRepoState(none.entry, reg)).toEqual({ state: 'no_license', action: 'add_mitnc' });
  });
});

describe('recordSiteScan + deriveSiteState', () => {
  it('detects a declaration without claim', () => {
    const reg = emptyRegistry(NOW);
    const ev = hostEvidence({ declared: true, token_blocks: { ClaudeBot: true, 'Claude-SearchBot': true, 'Claude-User': true, 'Claude-Agent': false } });
    const out = recordSiteScan(reg, siteResult([ev]), NOW) as { entry?: SiteEntry };
    expect(out.entry?.listing).toBe('detected');
    expect(deriveSiteState(out.entry!)).toEqual({ state: 'declared_detected', action: 'claim_site' });
    expect(reg.changes.at(-1)).toMatchObject({ type: 'detected' });
  });

  it('claims with declaration + claim file, assigns number, distinguishes probed', () => {
    const reg = emptyRegistry(NOW);
    const ev = hostEvidence({ declared: true, claim_wellknown: true, probed: true, probe_claudebot: 403 });
    const out = recordSiteScan(reg, siteResult([ev]), NOW) as { entry?: SiteEntry };
    expect(out.entry?.listing).toBe('claimed');
    expect(out.entry?.number).toBe(1);
    expect(out.entry?.claim_method).toBe('well-known');
    expect(deriveSiteState(out.entry!)).toEqual({ state: 'claimed_probed', action: 'copy_badge' });
    expect(computeCounts(reg)).toMatchObject({ sites: 1, probed: 1 });
  });

  it('a claim file without declaration is not a listing', () => {
    const reg = emptyRegistry(NOW);
    const ev = hostEvidence({ declared: false, claim_wellknown: true });
    const out = recordSiteScan(reg, siteResult([ev]), NOW) as { entry?: SiteEntry };
    expect(out.entry?.listing).toBe('detected');
    expect(deriveSiteState(out.entry!)).toEqual({ state: 'open', action: 'block' });
  });

  it('does not downgrade a claimed site when unreadable or on positive disproof, but records drift', () => {
    const reg = emptyRegistry(NOW);
    const claimedEv = hostEvidence({ declared: true, claim_wellknown: true });
    recordSiteScan(reg, siteResult([claimedEv]), NOW);
    const unreadable = hostEvidence({ unreadable: true, unreadable_reason: 'blocked', declared: false, claim_wellknown: false, robots_status: 403 });
    const kept = recordSiteScan(reg, siteResult([unreadable]), NOW) as { entry?: SiteEntry };
    expect(kept.entry?.listing).toBe('claimed');
    expect(kept.entry?.number).toBe(1);
    expect(kept.entry?.hosts[0]?.declared).toBe(true); // old evidence kept
    const revoked = hostEvidence({ declared: false, claim_wellknown: false });
    const locked = recordSiteScan(reg, siteResult([revoked]), NOW) as { entry?: SiteEntry };
    expect(locked.entry?.listing).toBe('claimed');
    expect(locked.entry?.number).toBe(1);
    expect(locked.entry?.claim_method).toBe('well-known');
    expect(locked.entry?.drift?.reasons).toEqual(['no_claim_proof', 'not_declared']);
    expect(reg.changes.at(-1)).toMatchObject({ type: 'claimed' });
    const recovered = recordSiteScan(reg, siteResult([claimedEv]), NOW) as { entry?: SiteEntry };
    expect(recovered.entry?.listing).toBe('claimed');
    expect(recovered.entry?.drift).toBeUndefined();
    expect(reg.next_number).toBe(2);
  });

  it('derives partial when an extra host lacks a claim', () => {
    const reg = emptyRegistry(NOW);
    const primary = hostEvidence({ declared: true, claim_wellknown: true, probed: true });
    const extra = hostEvidence({ host: 'docs.example.com', declared: true, claim_wellknown: false });
    const out = recordSiteScan(reg, siteResult([primary, extra]), NOW) as { entry?: SiteEntry };
    expect(deriveSiteState(out.entry!)).toEqual({ state: 'partial', action: 'complete_hosts', unverifiedHosts: ['docs.example.com'] });
  });

  it('unknown for unreadable primary', () => {
    const reg = emptyRegistry(NOW);
    const ev = hostEvidence({ host: 'example.com', unreadable: true, unreadable_reason: 'unreachable', robots_status: null });
    const out = recordSiteScan(reg, siteResult([ev]), NOW) as { entry?: SiteEntry };
    expect(out.entry?.listing).toBe('detected');
    expect(deriveSiteState(out.entry!)).toEqual({ state: 'unknown', action: 'none' });
  });

  it('records a site and repo in one monotonic numbering sequence', () => {
    const reg = emptyRegistry(NOW);
    const claim = { login: 'foo', commit: 'abc', committed_at: null, permission: 'admin' as const, method: 'commit' as const };
    recordRepoScan(reg, repoResult('github.com/foo/bar', { ...MITNC_FACTS, claim }), NOW);
    recordSiteScan(reg, siteResult([hostEvidence({ declared: true, claim_dns: true })]), NOW);
    expect(reg.next_number).toBe(3);
    expect(computeCounts(reg)).toMatchObject({ repos: 1, sites: 1, maintainers: 1, probed: 0 });
  });
});
