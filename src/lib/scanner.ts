import { createHash } from 'node:crypto';
import type { GitHubLike, Permission } from './github';
import { GitHubRateLimitError, GitHubRequestError } from './github';
import { classifyLicense, matchMitnc } from './license';
import { analyzeRobots, ANTHROPIC_ROBOTS_TOKENS, type AnthropicRobotsToken } from './robots';
import type { HostEvidence, RepoClaim, RepoFacts, RepoScanResult, SiteScanResult } from './registry';
import type { SafeFetch } from './safe-fetch';

export const CLAUDEBOT_PROBE_UA =
  'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)';
export const BROWSER_PROBE_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

import { CLAIM_FILE, SITE_CLAIM_FILE, TDMREP_FILE, DNS_CLAIM_TOKEN } from './mitnc-files';

export { CLAIM_FILE, SITE_CLAIM_FILE, TDMREP_FILE, DNS_CLAIM_TOKEN };

export interface ScannerDeps {
  github: GitHubLike;
  fetch: SafeFetch;
  resolveTxt: (hostname: string) => Promise<string[][]>;
  now: () => Date;
  userAgent: string;
}

const REPO_ID_RE = /^github\.com\/([^/]+)\/([^/]+)$/;

function emptyTokenBlocks(): Record<AnthropicRobotsToken, boolean> {
  const tokens = {} as Record<AnthropicRobotsToken, boolean>;
  for (const token of ANTHROPIC_ROBOTS_TOKENS) tokens[token] = false;
  return tokens;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function verifyRepoClaim(
  github: GitHubLike,
  owner: string,
  name: string,
  defaultBranch: string,
): Promise<{ claim: RepoClaim | null; note: string | null }> {
  const file = await github.getFile(owner, name, CLAIM_FILE, defaultBranch);
  if (!file) return { claim: null, note: null };
  const parsed = parseJson(file.text);
  if (!isRecord(parsed) || parsed.mitnc !== '1.0') return { claim: null, note: 'invalid_claim_file' };

  const commit = await github.getClaimCommit(owner, name, CLAIM_FILE);
  if (!commit) return { claim: null, note: 'claim_commit_missing' };
  if (!commit.added) return { claim: null, note: 'claim_commit_not_added' };
  if (!commit.authorLogin) return { claim: null, note: 'claim_commit_unlinked' };

  const permission: Permission = await github.getPermission(owner, name, commit.authorLogin);
  if (permission !== 'admin' && permission !== 'write') return { claim: null, note: `claim_permission_${permission}` };

  return {
    claim: {
      login: commit.authorLogin,
      commit: commit.sha,
      committed_at: commit.committedAt,
      permission,
      method: 'commit',
    },
    note: null,
  };
}

export async function scanRepo(id: string, deps: ScannerDeps): Promise<RepoScanResult> {
  const match = REPO_ID_RE.exec(id);
  if (!match) return { ok: false, id, reason: 'error', message: 'invalid repo id' };
  const owner = match[1]!;
  const name = match[2]!;

  try {
    const { status, repo } = await deps.github.getRepo(owner, name);
    if (!repo) {
      if (status === 404 || status === 410 || status === 451) return { ok: false, id, reason: 'not_found' };
      return { ok: false, id, reason: 'error', message: `github status ${status}` };
    }

    let license = await deps.github.getLicense(owner, name);
    if (!license) {
      // Fallback for repos whose license file GitHub does not index.
      const fallback = await deps.github.getFile(owner, name, 'LICENSE', repo.defaultBranch);
      if (fallback && fallback.text.trim()) {
        license = { path: 'LICENSE', spdx: repo.licenseSpdx, name: null, text: fallback.text };
      }
    }

    const text = license?.text ?? null;
    const m = matchMitnc(text);
    const classified = classifyLicense({ text, spdx: license?.spdx ?? repo.licenseSpdx });

    let claim: RepoClaim | null = null;
    let claimNote: string | null = null;
    if (classified.kind === 'mitnc' && m.status === 'exact') {
      const verified = await verifyRepoClaim(deps.github, owner, name, repo.defaultBranch);
      claim = verified.claim;
      claimNote = verified.note;
    }

    const facts: RepoFacts = {
      owner: repo.owner,
      name: repo.name,
      default_branch: repo.defaultBranch,
      description: repo.description,
      stars: repo.stars,
      homepage: repo.homepage,
      archived: repo.archived,
      fork: repo.fork,
      parent: repo.parentFullName ? repo.parentFullName.toLowerCase() : null,
      license_kind: classified.kind,
      license_spdx: license?.spdx ?? repo.licenseSpdx ?? null,
      license_path: license?.path ?? null,
      mitnc_status: m.status,
      mitnc_hash: m.normalized_sha256 || null,
      mitnc_features: m.features,
      claim,
      claim_note: claimNote,
    };
    return { ok: true, id, facts };
  } catch (err) {
    if (err instanceof GitHubRateLimitError) return { ok: false, id, reason: 'rate_limited' };
    if (err instanceof GitHubRequestError) return { ok: false, id, reason: 'error', message: err.message };
    return { ok: false, id, reason: 'error', message: err instanceof Error ? err.message : 'unknown error' };
  }
}

function tdmReserved(parsed: unknown): boolean {
  const rules = Array.isArray(parsed) ? parsed : isRecord(parsed) ? [parsed] : [];
  return rules.some((rule) => {
    if (!isRecord(rule)) return false;
    const location = typeof rule.location === 'string' ? rule.location.trim() : '/';
    const okLocation = location === '/' || location === '*' || location === '';
    return okLocation && rule['tdm-reservation'] === 1;
  });
}

function dnsTxtHasClaim(records: string[][]): boolean {
  for (const chunks of records) {
    const record = chunks.join('').trim().toLowerCase();
    if (!record) continue;
    if (record === DNS_CLAIM_TOKEN) return true;
    if (record.split(/[;\s]+/).includes(DNS_CLAIM_TOKEN)) return true;
  }
  return false;
}

export async function scanHost(host: string, deps: ScannerDeps): Promise<HostEvidence> {
  const nowIso = deps.now().toISOString();
  const origin = `https://${host}`;

  let robotsStatus: number | null = null;
  let robotsText: string | null = null;
  try {
    const res = await deps.fetch(`${origin}/robots.txt`, {
      userAgent: deps.userAgent,
      headers: { accept: 'text/plain' },
      maxBytes: 500_000,
    });
    robotsStatus = res.status;
    if (res.status === 200) robotsText = res.body;
  } catch {
    robotsStatus = null;
  }
  const analysis = robotsText != null ? analyzeRobots(robotsText) : null;
  const robotsOk = robotsStatus === 200 || robotsStatus === 404 || robotsStatus === 410;
  const unreadable = !robotsOk;
  const unreadableReason = unreadable ? (robotsStatus === 401 || robotsStatus === 403 ? 'blocked' : 'unreachable') : undefined;

  let tdmHeader = false;
  try {
    const res = await deps.fetch(`${origin}/`, {
      userAgent: deps.userAgent,
      headers: { accept: 'text/html' },
      maxBytes: 200_000,
    });
    const header = res.headers['tdm-reservation'];
    const value = Array.isArray(header) ? header[0] : header;
    tdmHeader = typeof value === 'string' && value.trim() === '1';
  } catch {
    tdmHeader = false;
  }

  let tdmJsonReserved = false;
  try {
    const res = await deps.fetch(`${origin}/${TDMREP_FILE}`, {
      userAgent: deps.userAgent,
      headers: { accept: 'application/json' },
      maxBytes: 100_000,
    });
    if (res.status === 200) tdmJsonReserved = tdmReserved(parseJson(res.body));
  } catch {
    tdmJsonReserved = false;
  }

  let claimWellknown = false;
  try {
    const res = await deps.fetch(`${origin}/${SITE_CLAIM_FILE}`, {
      userAgent: deps.userAgent,
      headers: { accept: 'application/json' },
      maxBytes: 300_000,
    });
    if (res.status === 200) {
      const parsed = parseJson(res.body);
      claimWellknown = isRecord(parsed) && parsed.mitnc === '1.0' && parsed.claim === 'site';
    }
  } catch {
    claimWellknown = false;
  }

  let claimDns = false;
  try {
    claimDns = dnsTxtHasClaim(await deps.resolveTxt(`_mitnc.${host}`));
  } catch {
    claimDns = false;
  }

  let probeClaudebot: number | null = null;
  try {
    const res = await deps.fetch(`${origin}/`, {
      userAgent: CLAUDEBOT_PROBE_UA,
      headers: { accept: 'text/html' },
      maxBytes: 300_000,
      maxRedirects: 0,
      timeoutMs: 5000,
    });
    probeClaudebot = res.status;
  } catch {
    probeClaudebot = null;
  }

  let probeBrowser: number | null = null;
  try {
    const res = await deps.fetch(`${origin}/`, {
      userAgent: BROWSER_PROBE_UA,
      headers: { accept: 'text/html' },
      maxBytes: 300_000,
      maxRedirects: 0,
      timeoutMs: 5000,
    });
    probeBrowser = res.status;
  } catch {
    probeBrowser = null;
  }

  const declared = Boolean(analysis?.declared) || tdmJsonReserved || tdmHeader;
  const probed =
    probeClaudebot !== null &&
    (probeClaudebot === 403 || probeClaudebot === 429) &&
    probeBrowser !== null &&
    probeBrowser >= 200 &&
    probeBrowser < 300;

  return {
    host,
    checked_at: nowIso,
    unreadable,
    unreadable_reason: unreadableReason,
    robots_status: robotsStatus,
    robots_sha256: robotsText != null ? createHash('sha256').update(robotsText).digest('hex') : null,
    token_blocks: analysis ? analysis.tokens : emptyTokenBlocks(),
    shared_training_blocked: analysis?.sharedTrainingBlocked ?? false,
    content_signal: analysis?.contentSignal ?? null,
    tdm_json_reserved: tdmJsonReserved,
    tdm_header: tdmHeader,
    claim_wellknown: claimWellknown,
    claim_dns: claimDns,
    probe_claudebot: probeClaudebot,
    probe_browser: probeBrowser,
    declared,
    probed,
  };
}

export async function scanSite(id: string, deps: ScannerDeps, hosts?: string[]): Promise<SiteScanResult> {
  try {
    const list = [id, ...(hosts ?? []).filter((h) => h && h !== id)];
    const unique = Array.from(new Set(list));
    const evidence: HostEvidence[] = [];
    for (const host of unique) {
      evidence.push(await scanHost(host, deps));
    }
    return { ok: true, id, hosts: evidence };
  } catch (err) {
    return { ok: false, id, reason: 'error', message: err instanceof Error ? err.message : 'unknown error' };
  }
}
