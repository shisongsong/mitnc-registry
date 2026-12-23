import type { AnthropicRobotsToken } from './robots';
import type { LicenseKind } from './license';

export interface RepoClaim {
  login: string;
  commit: string;
  committed_at: string | null;
  permission: 'admin' | 'write';
  method: 'commit';
}

export interface RepoFacts {
  owner: string;
  name: string;
  default_branch: string;
  description: string | null;
  stars: number;
  homepage: string | null;
  archived: boolean;
  fork: boolean;
  parent: string | null;
  license_kind: LicenseKind;
  license_spdx: string | null;
  license_path: string | null;
  mitnc_status: 'exact' | 'near' | 'none';
  mitnc_hash: string | null;
  mitnc_features: string[];
  claim: RepoClaim | null;
  claim_note: string | null;
}

export interface ClaimDrift {
  since: string;
  last_checked_at: string;
  reasons: string[];
}

export interface RepoEntry extends RepoFacts {
  id: string;
  kind: 'repo';
  listing: 'detected' | 'claimed';
  number?: number;
  claimed_at?: string;
  first_seen_at: string;
  last_verified_at: string;
  readable: boolean;
  unreadable_reason?: 'not_found';
  error?: string;
  /** Present when a locked claim's live evidence currently fails re-verification. */
  drift?: ClaimDrift;
}

export interface HostEvidence {
  host: string;
  checked_at: string;
  unreadable: boolean;
  unreadable_reason?: 'blocked' | 'unreachable';
  robots_status: number | null;
  robots_sha256: string | null;
  token_blocks: Record<AnthropicRobotsToken, boolean>;
  shared_training_blocked: boolean;
  content_signal: Record<string, string> | null;
  tdm_json_reserved: boolean;
  tdm_header: boolean;
  claim_wellknown: boolean;
  claim_dns: boolean;
  probe_claudebot: number | null;
  probe_browser: number | null;
  declared: boolean;
  probed: boolean;
}

export interface SiteEntry {
  id: string;
  kind: 'site';
  listing: 'detected' | 'claimed';
  number?: number;
  claimed_at?: string;
  first_seen_at: string;
  last_verified_at: string;
  hosts: HostEvidence[];
  claim_method: 'well-known' | 'dns' | null;
  error?: string;
  /** Present when a locked claim's live evidence currently fails re-verification. */
  drift?: ClaimDrift;
}

export type Entry = RepoEntry | SiteEntry;

export type ChangeType = 'detected' | 'claimed' | 'downgraded' | 'removed' | 'suppressed';

export interface Change {
  at: string;
  id: string;
  kind: 'repo' | 'site';
  type: ChangeType;
  number?: number;
  note?: string;
}

export interface RegistryFile {
  version: 1;
  updated_at: string;
  next_number: number;
  entries: Entry[];
  suppressed: string[];
  changes: Change[];
}

export type RepoScanResult =
  | { ok: true; id: string; facts: RepoFacts }
  | { ok: false; id: string; reason: 'not_found' | 'rate_limited' | 'error'; message?: string };

export type SiteScanResult =
  | { ok: true; id: string; hosts: HostEvidence[] }
  | { ok: false; id: string; reason: string; message?: string };

export interface RecordOutcome {
  entry?: Entry;
  resolvedTo?: string;
  suppressed?: true;
  error?: string;
}

const MAX_CHANGES = 1000;

export function emptyRegistry(nowIso: string): RegistryFile {
  return { version: 1, updated_at: nowIso, next_number: 1, entries: [], suppressed: [], changes: [] };
}

export function primaryHost(entry: SiteEntry): HostEvidence | undefined {
  return entry.hosts.find((h) => h.host === entry.id) ?? entry.hosts[0];
}

export function findEntry(reg: RegistryFile, id: string): Entry | undefined {
  return reg.entries.find((e) => e.id === id);
}

export function isFoldedFork(entry: RepoEntry, reg: RegistryFile): boolean {
  if (!entry.fork || !entry.parent || entry.parent === entry.id) return false;
  const parent = reg.entries.find((e) => e.id === entry.parent && e.kind === 'repo') as RepoEntry | undefined;
  return parent?.listing === 'claimed';
}

function pushChange(reg: RegistryFile, change: Change): void {
  reg.changes.push(change);
  if (reg.changes.length > MAX_CHANGES) reg.changes = reg.changes.slice(reg.changes.length - MAX_CHANGES);
}

function validClaimDate(value: string | null | undefined, nowIso: string): string | null {
  if (!value) return null;
  const t = Date.parse(value);
  if (Number.isNaN(t)) return null;
  if (t < Date.parse('2000-01-01T00:00:00.000Z')) return null;
  if (t > Date.parse(nowIso) + 24 * 3600 * 1000) return null;
  return new Date(t).toISOString();
}

function driftFor(existing: { drift?: ClaimDrift } | undefined, reasons: string[], nowIso: string): ClaimDrift | undefined {
  if (reasons.length === 0) return undefined;
  return { since: existing?.drift?.since ?? nowIso, last_checked_at: nowIso, reasons: [...new Set(reasons)].sort() };
}

function foldForks(reg: RegistryFile, parentId: string, nowIso: string): void {
  for (let i = reg.entries.length - 1; i >= 0; i--) {
    const e = reg.entries[i]!;
    if (e.kind !== 'repo' || e.id === parentId) continue;
    if (!e.fork || e.parent !== parentId) continue;
    reg.entries.splice(i, 1);
    pushChange(reg, { at: nowIso, id: e.id, kind: 'repo', type: 'removed', note: `fork folded into upstream ${parentId}` });
  }
}

export function recordRepoScan(reg: RegistryFile, result: RepoScanResult, nowIso: string): RecordOutcome {
  const id = result.id;
  if (reg.suppressed.includes(id)) return { suppressed: true };
  const idx = reg.entries.findIndex((e) => e.id === id && e.kind === 'repo');
  const existing = idx >= 0 ? (reg.entries[idx] as RepoEntry) : undefined;

  if (!result.ok) {
    if (result.reason === 'not_found') {
      if (!existing) return { error: 'not_found' };
      // Claims are locked: a previously claimed repo is not un-claimed by a
      // missing/renamed/private target. Flag drift and keep its number/listing.
      if (existing.listing === 'claimed') {
        const updated: RepoEntry = {
          ...existing,
          readable: false,
          unreadable_reason: 'not_found',
          error: undefined,
          drift: driftFor(existing, ['not_found'], nowIso),
          last_verified_at: nowIso,
        };
        reg.entries[idx] = updated;
        return { entry: updated };
      }
      const updated: RepoEntry = {
        ...existing,
        readable: false,
        unreadable_reason: 'not_found',
        error: undefined,
        listing: 'detected',
        first_seen_at: existing.first_seen_at,
        last_verified_at: nowIso,
      };
      delete updated.number;
      delete updated.claimed_at;
      reg.entries[idx] = updated;
      return { entry: updated };
    }
    return { error: result.reason };
  }

  const facts = result.facts;

  if (facts.fork && facts.parent && facts.parent !== id) {
    const parent = reg.entries.find((e) => e.id === facts.parent && e.kind === 'repo') as RepoEntry | undefined;
    if (parent?.listing === 'claimed') {
      if (existing) {
        reg.entries.splice(idx, 1);
        pushChange(reg, { at: nowIso, id, kind: 'repo', type: 'removed', note: `fork folded into upstream ${facts.parent}` });
      }
      return { resolvedTo: facts.parent };
    }
  }

  const claimedNow = facts.license_kind === 'mitnc' && facts.mitnc_status === 'exact' && facts.claim !== null;
  const wasClaimed = existing?.listing === 'claimed';
  const entry: RepoEntry = {
    ...facts,
    // A claim, once granted, is locked. Live drift is recorded, not downgraded.
    claim: facts.claim ?? (wasClaimed ? existing.claim : null),
    claim_note: facts.claim_note ?? (wasClaimed ? existing.claim_note : null),
    id,
    kind: 'repo',
    listing: claimedNow || wasClaimed ? 'claimed' : 'detected',
    first_seen_at: existing?.first_seen_at ?? nowIso,
    last_verified_at: nowIso,
    readable: true,
  };
  if (entry.listing === 'claimed') {
    if (existing?.number != null) entry.number = existing.number;
    if (existing?.claimed_at) entry.claimed_at = existing.claimed_at;
    if (wasClaimed && !claimedNow) {
      const reasons = [];
      if (facts.license_kind !== 'mitnc' || facts.mitnc_status !== 'exact') reasons.push('license');
      if (facts.claim === null) reasons.push('claim');
      entry.drift = driftFor(existing, reasons, nowIso);
    }
  }
  if (claimedNow) {
    if (entry.number == null) {
      entry.number = reg.next_number;
      reg.next_number += 1;
      entry.claimed_at = validClaimDate(facts.claim?.committed_at, nowIso) ?? nowIso;
    }
    if (!wasClaimed) {
      pushChange(reg, { at: nowIso, id, kind: 'repo', type: 'claimed', number: entry.number });
    }
  } else if (!wasClaimed) {
    if (!existing) pushChange(reg, { at: nowIso, id, kind: 'repo', type: 'detected' });
    delete entry.number;
    delete entry.claimed_at;
  }

  if (idx >= 0) reg.entries[idx] = entry;
  else reg.entries.push(entry);

  if (claimedNow) foldForks(reg, id, nowIso);
  return { entry };
}

export function recordSiteScan(reg: RegistryFile, result: SiteScanResult, nowIso: string): RecordOutcome {
  const id = result.id;
  if (reg.suppressed.includes(id)) return { suppressed: true };
  const idx = reg.entries.findIndex((e) => e.id === id && e.kind === 'site');
  const existing = idx >= 0 ? (reg.entries[idx] as SiteEntry) : undefined;

  if (!result.ok) return { error: result.reason };

  const hosts = [...result.hosts].sort((a, b) => (a.host === id ? -1 : b.host === id ? 1 : 0));
  const primary = hosts.find((h) => h.host === id);
  if (!primary) return { error: 'invalid_scan' };

  // Transient inability to read a previously known host must never downgrade it.
  if (existing && primary.unreadable) return { entry: existing };

  const claimMethod: 'well-known' | 'dns' | null = primary.claim_wellknown ? 'well-known' : primary.claim_dns ? 'dns' : null;
  const claimedNow = !primary.unreadable && primary.declared && claimMethod !== null;
  const wasClaimed = existing?.listing === 'claimed';

  const entry: SiteEntry = {
    id,
    kind: 'site',
    // A claim, once granted, is locked. Live drift is recorded, not downgraded.
    listing: claimedNow || wasClaimed ? 'claimed' : 'detected',
    first_seen_at: existing?.first_seen_at ?? nowIso,
    last_verified_at: nowIso,
    hosts,
    claim_method: claimMethod ?? (wasClaimed ? existing.claim_method : null),
  };
  if (entry.listing === 'claimed') {
    if (existing?.number != null) entry.number = existing.number;
    if (existing?.claimed_at) entry.claimed_at = existing.claimed_at;
    if (wasClaimed && !claimedNow) {
      const reasons = [];
      if (!primary.declared) reasons.push('not_declared');
      if (claimMethod === null) reasons.push('no_claim_proof');
      entry.drift = driftFor(existing, reasons, nowIso);
    }
  }

  if (claimedNow) {
    if (entry.number == null) {
      entry.number = reg.next_number;
      reg.next_number += 1;
      entry.claimed_at = nowIso;
    }
    if (!wasClaimed) {
      pushChange(reg, { at: nowIso, id, kind: 'site', type: 'claimed', number: entry.number });
    }
  } else if (!wasClaimed) {
    if (!existing) pushChange(reg, { at: nowIso, id, kind: 'site', type: 'detected' });
    delete entry.number;
    delete entry.claimed_at;
  }

  if (idx >= 0) reg.entries[idx] = entry;
  else reg.entries.push(entry);
  return { entry };
}

export function suppressEntry(reg: RegistryFile, id: string, nowIso: string): boolean {
  const idx = reg.entries.findIndex((e) => e.id === id);
  const existing = idx >= 0 ? reg.entries[idx] : undefined;
  if (!existing && reg.suppressed.includes(id)) return false;
  if (idx >= 0) reg.entries.splice(idx, 1);
  if (!reg.suppressed.includes(id)) reg.suppressed.push(id);
  pushChange(reg, { at: nowIso, id, kind: existing?.kind ?? 'repo', type: 'suppressed' });
  return true;
}

export interface Counts {
  repos: number;
  maintainers: number;
  sites: number;
  probed: number;
  detected: number;
}

export function computeCounts(reg: RegistryFile): Counts {
  let repos = 0;
  let sites = 0;
  let probed = 0;
  let detected = 0;
  const maintainers = new Set<string>();
  for (const entry of reg.entries) {
    if (entry.listing === 'detected') {
      detected += 1;
      continue;
    }
    if (entry.kind === 'repo') {
      if (isFoldedFork(entry, reg)) continue;
      repos += 1;
      if (entry.claim) maintainers.add(entry.claim.login.toLowerCase());
    } else {
      sites += 1;
      const primary = primaryHost(entry);
      if (primary?.probed) probed += 1;
    }
  }
  return { repos, maintainers: maintainers.size, sites, probed, detected };
}

export function claimedRepos(reg: RegistryFile): RepoEntry[] {
  return reg.entries
    .filter((e): e is RepoEntry => e.kind === 'repo' && e.listing === 'claimed' && !isFoldedFork(e, reg))
    .sort((a, b) => (b.number ?? 0) - (a.number ?? 0));
}

export function claimedSites(reg: RegistryFile): SiteEntry[] {
  return reg.entries
    .filter((e): e is SiteEntry => e.kind === 'site' && e.listing === 'claimed')
    .sort((a, b) => (b.number ?? 0) - (a.number ?? 0));
}

/** Tolerates older or hand-edited registry files; returns a complete RegistryFile. */
export function normalizeRegistry(raw: any): RegistryFile {
  return {
    version: 1,
    updated_at: typeof raw?.updated_at === 'string' ? raw.updated_at : new Date(0).toISOString(),
    next_number: Number.isInteger(raw?.next_number) && raw.next_number > 0 ? raw.next_number : 1,
    entries: Array.isArray(raw?.entries) ? raw.entries : [],
    suppressed: Array.isArray(raw?.suppressed) ? raw.suppressed : [],
    changes: Array.isArray(raw?.changes) ? raw.changes : [],
  };
}
