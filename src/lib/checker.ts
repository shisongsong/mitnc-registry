import {
  findEntry,
  primaryHost,
  recordRepoScan,
  recordSiteScan,
  type Entry,
  type HostEvidence,
  type RegistryFile,
  type RepoEntry,
  type SiteEntry,
} from './registry';
import { ANTHROPIC_ROBOTS_TOKENS } from './robots';
import { scanRepo, scanSite, type ScannerDeps } from './scanner';
import type { RegistryStoreLike } from './registry-store';

export type CheckOutcome =
  | { type: 'entry'; entry: Entry }
  | { type: 'resolved'; parentId: string }
  | { type: 'suppressed' };

export interface Checker {
  check(kind: 'repo' | 'site', id: string, clientKey?: string): Promise<CheckOutcome>;
}

export interface CheckerOptions {
  store: RegistryStoreLike;
  scanner: ScannerDeps;
  freshnessMs?: number;
  livePerMinute?: number;
}

export type UnknownError = 'not_found' | 'rate_limited' | 'scan_failed' | 'busy';

function mapError(code: string | undefined): UnknownError {
  if (code === 'not_found') return 'not_found';
  if (code === 'rate_limited') return 'rate_limited';
  if (code === 'busy') return 'busy';
  return 'scan_failed';
}

function emptyHostEvidence(host: string, nowIso: string): HostEvidence {
  const token_blocks = {} as Record<(typeof ANTHROPIC_ROBOTS_TOKENS)[number], boolean>;
  for (const token of ANTHROPIC_ROBOTS_TOKENS) token_blocks[token] = false;
  return {
    host,
    checked_at: nowIso,
    unreadable: true,
    unreadable_reason: 'unreachable',
    robots_status: null,
    robots_sha256: null,
    token_blocks,
    shared_training_blocked: false,
    content_signal: null,
    tdm_json_reserved: false,
    tdm_header: false,
    claim_wellknown: false,
    claim_dns: false,
    probe_claudebot: null,
    probe_browser: null,
    declared: false,
    probed: false,
  };
}

export function syntheticRepoUnknown(id: string, error: UnknownError, nowIso: string): RepoEntry {
  const parts = id.split('/');
  return {
    id,
    kind: 'repo',
    listing: 'detected',
    first_seen_at: nowIso,
    last_verified_at: nowIso,
    owner: parts[1] ?? '',
    name: parts[2] ?? '',
    default_branch: 'main',
    description: null,
    stars: 0,
    homepage: null,
    archived: false,
    fork: false,
    parent: null,
    license_kind: 'none',
    license_spdx: null,
    license_path: null,
    mitnc_status: 'none',
    mitnc_hash: null,
    mitnc_features: [],
    claim: null,
    claim_note: null,
    readable: false,
    unreadable_reason: error === 'not_found' ? 'not_found' : undefined,
    error,
  };
}

export function syntheticSiteUnknown(id: string, error: UnknownError, nowIso: string): SiteEntry {
  return {
    id,
    kind: 'site',
    listing: 'detected',
    first_seen_at: nowIso,
    last_verified_at: nowIso,
    hosts: [emptyHostEvidence(id, nowIso)],
    claim_method: null,
    error,
  };
}

export function createChecker(opts: CheckerOptions): Checker {
  const freshnessMs = opts.freshnessMs ?? 10 * 60 * 1000;
  const liveLimit = opts.livePerMinute ?? 30;
  const inflight = new Map<string, Promise<CheckOutcome>>();
  const buckets = new Map<string, { windowStart: number; count: number }>();
  const nowMs = (): number => opts.scanner.now().getTime();
  const nowIso = (): string => opts.scanner.now().toISOString();

  function allowLive(clientKey: string | undefined): boolean {
    if (!clientKey) return true;
    const t = nowMs();
    const bucket = buckets.get(clientKey);
    if (!bucket || t - bucket.windowStart >= 60_000) {
      buckets.set(clientKey, { windowStart: t, count: 1 });
      if (buckets.size > 10_000) buckets.clear();
      return true;
    }
    if (bucket.count >= liveLimit) return false;
    bucket.count += 1;
    return true;
  }

  const fresh = (entry: Entry): boolean => nowMs() - Date.parse(entry.last_verified_at) < freshnessMs;

  async function lookup(id: string, reg?: RegistryFile): Promise<Entry | undefined> {
    const r = reg ?? (await opts.store.load());
    return findEntry(r, id);
  }

  async function doCheck(kind: 'repo' | 'site', id: string, clientKey: string | undefined): Promise<CheckOutcome> {
    const reg = await opts.store.load();
    if (reg.suppressed.includes(id)) return { type: 'suppressed' };
    const cached = findEntry(reg, id);
    if (cached && fresh(cached)) return { type: 'entry', entry: cached };

    if (!allowLive(clientKey)) {
      if (cached) return { type: 'entry', entry: cached };
      const synthetic = kind === 'repo' ? syntheticRepoUnknown(id, 'busy', nowIso()) : syntheticSiteUnknown(id, 'busy', nowIso());
      return { type: 'entry', entry: synthetic };
    }

    try {
      if (kind === 'repo') {
        const scan = await scanRepo(id, opts.scanner);
        const outcome = await opts.store.update((draft) => recordRepoScan(draft, scan, nowIso()));
        if (outcome.suppressed) return { type: 'suppressed' };
        if (outcome.resolvedTo) return { type: 'resolved', parentId: outcome.resolvedTo };
        if (outcome.entry) return { type: 'entry', entry: outcome.entry };
        const stale = await lookup(id);
        if (stale) return { type: 'entry', entry: stale };
        return { type: 'entry', entry: syntheticRepoUnknown(id, mapError(outcome.error), nowIso()) };
      }

      const cachedSite = cached?.kind === 'site' ? cached : undefined;
      const hosts = cachedSite ? cachedSite.hosts.map((h) => h.host) : [id];
      const scan = await scanSite(id, opts.scanner, hosts);
      const outcome = await opts.store.update((draft) => recordSiteScan(draft, scan, nowIso()));
      if (outcome.suppressed) return { type: 'suppressed' };
      if (outcome.entry) return { type: 'entry', entry: outcome.entry };
      const stale = await lookup(id);
      if (stale) return { type: 'entry', entry: stale };
      return { type: 'entry', entry: syntheticSiteUnknown(id, mapError(outcome.error), nowIso()) };
    } catch {
      const stale = await lookup(id);
      if (stale) return { type: 'entry', entry: stale };
      const synthetic = kind === 'repo' ? syntheticRepoUnknown(id, 'scan_failed', nowIso()) : syntheticSiteUnknown(id, 'scan_failed', nowIso());
      return { type: 'entry', entry: synthetic };
    }
  }

  return {
    check(kind, id, clientKey) {
      const existing = inflight.get(id);
      if (existing) return existing;
      const pending = doCheck(kind, id, clientKey).finally(() => {
        if (inflight.get(id) === pending) inflight.delete(id);
      });
      inflight.set(id, pending);
      return pending;
    },
  };
}

/** True when a stored entry has no fresh evidence yet (used by tests / tooling). */
export function entryHasHost(entry: Entry, host: string): boolean {
  return entry.kind === 'site' && primaryHost(entry)?.host === host;
}
