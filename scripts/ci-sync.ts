/**
 * Scheduled sync for the Cloudflare Workers deployment (run by GitHub Actions).
 * Scans targets locally with the Node scanner, posts batches to the Worker's
 * /internal/* API, uploads a signed snapshot and pre-renders share-card PNGs.
 *
 * Env: SITE_URL (default https://lets.openanthropic.com), IMPORT_TOKEN (required),
 *      SCAN_GITHUB_TOKEN (optional PAT, strongly recommended), MITNC_SIGNING_KEY (optional),
 *      SEED_FILE (default data/seed.txt), SKIP_CARDS=1 to skip card uploads.
 */
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { resolveTxt } from 'node:dns/promises';
import { renderCardPng } from '../src/lib/card';
import { renderCardSvg } from '../src/lib/card-svg';
import { GitHub } from '../src/lib/github';
import { INDEXNOW_KEY } from '../src/lib/indexnow';
import { parseInput } from '../src/lib/ids';
import type { Entry, RepoEntry, RepoScanResult, SiteEntry, SiteScanResult } from '../src/lib/registry';
import { scanRepo, scanSite, type ScannerDeps } from '../src/lib/scanner';
import { defaultSafeFetch } from '../src/lib/safe-fetch';
import { signSnapshot } from '../src/lib/store';

const siteUrl = (process.env.SITE_URL ?? process.env.SITE_ORIGIN ?? 'https://lets.openanthropic.com').replace(/\/+$/, '');
const token = process.env.IMPORT_TOKEN;
if (!token) {
  console.error('IMPORT_TOKEN is required');
  process.exit(1);
}
const auth = { authorization: `Bearer ${token}` };

async function siteFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(`${siteUrl}${path}`, {
    ...init,
    headers: { ...auth, ...((init.headers as Record<string, string> | undefined) ?? {}) },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`${init.method ?? 'GET'} ${path} -> ${res.status} ${text.slice(0, 200)}`);
  }
  return res;
}

async function loadRegistry(): Promise<{ text: string; entries: any[] }> {
  const res = await siteFetch('/registry.json');
  const text = await res.text();
  let parsed: any = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = null;
  }
  return { text, entries: Array.isArray(parsed?.entries) ? parsed.entries : [] };
}

interface Target {
  kind: 'repo' | 'site';
  id: string;
  hosts?: string[];
}

/** Rebuild the minimal entry shape needed by the share-card renderer. */
function cardEntry(raw: any): Entry | null {
  if (raw?.listing !== 'claimed' || typeof raw.number !== 'number' || typeof raw.id !== 'string') return null;
  const base = {
    id: raw.id,
    number: raw.number,
    listing: 'claimed' as const,
    claimed_at: typeof raw.claimed_at === 'string' ? raw.claimed_at : undefined,
    last_verified_at: typeof raw.last_verified_at === 'string' ? raw.last_verified_at : new Date(0).toISOString(),
  };
  if (raw.kind === 'repo') {
    const parts = raw.id.split('/');
    return { ...base, kind: 'repo', owner: parts[1] ?? '', name: parts[2] ?? '' } as unknown as RepoEntry;
  }
  if (raw.kind === 'site') {
    const hosts = Array.isArray(raw.hosts) ? raw.hosts.filter((h: any) => h && typeof h.host === 'string') : [];
    return { ...base, kind: 'site', hosts } as unknown as SiteEntry;
  }
  return null;
}


interface GhSearchItem {
  full_name?: string;
  fork?: boolean;
  repository?: { full_name?: string; fork?: boolean };
}

async function ghSearch(token: string, pathAndQuery: string): Promise<GhSearchItem[] | null> {
  try {
    const res = await fetch(`https://api.github.com${pathAndQuery}`, {
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${token}`,
        'user-agent': 'MITNCRegistryBot/1.0',
        'x-github-api-version': '2022-11-28',
      },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      console.warn(`  discovery ${res.status} on ${pathAndQuery.split('?')[0]}`);
      return null;
    }
    const data = (await res.json()) as { items?: GhSearchItem[] };
    return Array.isArray(data.items) ? data.items : [];
  } catch (err) {
    console.warn(`  discovery failed: ${err instanceof Error ? err.message : String(err)}`);
    return null;
  }
}

/**
 * Find MITNC adopters on GitHub without a seed list: repos tagged topic:mitnc,
 * popular repos mentioning MITNC-1.0, and LICENSE files containing the text.
 * Only new candidates get scanned; candidates whose license is not an exact
 * MITNC-1.0 match are dropped before import (see the discovered set below).
 */
async function discoverRepos(token: string): Promise<string[]> {
  const queries: Array<{ path: string; fromCode?: boolean }> = [
    { path: `/search/repositories?q=${encodeURIComponent('topic:mitnc')}&sort=stars&order=desc&per_page=60` },
    { path: `/search/repositories?q=${encodeURIComponent('"MITNC-1.0" in:readme')}&sort=stars&order=desc&per_page=60` },
    { path: `/search/code?q=${encodeURIComponent('"MITNC-1.0" filename:LICENSE')}&per_page=60`, fromCode: true },
    { path: `/search/code?q=${encodeURIComponent('"MIT + NO CLAUDE" filename:LICENSE')}&per_page=60`, fromCode: true },
    { path: `/search/code?q=${encodeURIComponent('filename:.mitnc.json')}&per_page=60`, fromCode: true },
  ];
  const ids = new Set<string>();
  for (const { path, fromCode } of queries) {
    const items = await ghSearch(token, path);
    for (const item of items ?? []) {
      const repo = fromCode ? item.repository : item;
      if (!repo || repo.fork) continue;
      const full = repo.full_name;
      if (!full || full.toLowerCase() === 'the-shop/mitnc') continue;
      const parsed = parseInput(`https://github.com/${full}`);
      if (parsed.kind === 'repo') ids.add(parsed.id);
    }
  }
  return [...ids];
}


interface AwesomeAdopter {
  repo?: string;
  stars?: number;
  evidence_class?: string;
}

/**
 * Candidate backlog from the independent awesome-mitnc index (adopters only;
 * no claims or evidence are imported from it — every repo is verified here
 * from GitHub's own LICENSE file and claim commit). Confirmed LICENSE-file
 * adopters come first, then by stars.
 */
async function awesomeCandidates(): Promise<string[]> {
  try {
    const res = await fetch('https://raw.githubusercontent.com/manuelpaulo/awesome-mitnc/main/data.json', {
      headers: { 'user-agent': 'MITNCRegistryBot/1.0' },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      console.warn(`  awesome-mitnc ${res.status}`);
      return [];
    }
    const data = (await res.json()) as { adopters?: AwesomeAdopter[] };
    const list = (Array.isArray(data.adopters) ? data.adopters : [])
      .filter((a) => typeof a.repo === 'string' && a.repo.includes('/'))
      .sort((a, b) => {
        const ca = a.evidence_class === 'confirmed' ? 1 : 0;
        const cb = b.evidence_class === 'confirmed' ? 1 : 0;
        return cb - ca || (b.stars ?? 0) - (a.stars ?? 0);
      });
    const ids: string[] = [];
    for (const a of list) {
      if (!a.repo) continue;
      const parsed = parseInput(`https://github.com/${a.repo}`);
      if (parsed.kind === 'repo' && parsed.id !== 'github.com/the-shop/mitnc') ids.push(parsed.id);
    }
    return [...new Set(ids)];
  } catch (err) {
    console.warn(`  awesome-mitnc failed: ${err instanceof Error ? err.message : String(err)}`);
    return [];
  }
}

async function main(): Promise<void> {
  const syncStartedAt = new Date().toISOString();
  const seedPath = resolve(process.env.SEED_FILE ?? 'data/seed.txt');
  const targets = new Map<string, Target>();
  const addRepo = (id: string) => {
    if (!targets.has(id)) targets.set(id, { kind: 'repo', id });
  };
  const addSite = (id: string, hosts?: string[]) => {
    const prev = targets.get(id);
    const merged = Array.from(new Set([id, ...(hosts ?? []), ...(prev?.hosts ?? [])]));
    targets.set(id, { kind: 'site', id, hosts: merged });
  };

  const recheckMs = Number(process.env.RECHECK_HOURS ?? '168') * 3600_000;
  const remote = await loadRegistry();
  const knownIds = new Set<string>(
    remote.entries.map((e: { id?: unknown }) => e?.id).filter((id): id is string => typeof id === 'string'),
  );
  let freshSkipped = 0;
  for (const entry of remote.entries) {
    // Claimed entries are re-verified every run; detected entries only when
    // their last check is older than RECHECK_HOURS (default 7 days). This
    // keeps the GitHub API budget for new candidates and stale re-checks.
    if (
      entry?.kind === 'repo' &&
      entry.listing !== 'claimed' &&
      typeof entry.last_verified_at === 'string' &&
      Date.now() - Date.parse(entry.last_verified_at) < recheckMs
    ) {
      freshSkipped += 1;
      continue;
    }
    if (entry?.kind === 'repo' && typeof entry.id === 'string') addRepo(entry.id);
    else if (entry?.kind === 'site' && typeof entry.id === 'string') {
      const hosts = Array.isArray(entry.hosts)
        ? entry.hosts.map((h: any) => h?.host).filter((h: any) => typeof h === 'string')
        : [];
      addSite(entry.id, hosts);
    }
  }
  if (freshSkipped > 0) console.log(`Skipped ${freshSkipped} recently verified detected entries`);
  if (existsSync(seedPath)) {
    const lines = (await readFile(seedPath, 'utf8'))
      .split(/\r?\n/)
      .map((line) => line.replace(/#.*$/, '').trim())
      .filter(Boolean);
    for (const line of lines) {
      const parsed = parseInput(line);
      if (parsed.kind === 'repo') addRepo(parsed.id);
      else if (parsed.kind === 'site') addSite(parsed.id);
      else console.warn(`seed skipped (${parsed.reason}): ${line}`);
    }
  }

  const discovered = new Set<string>();
  const rejectedNow: string[] = [];
  const rejectedKnown = new Set<string>();
  try {
    const res = await siteFetch('/internal/discovery');
    const data = (await res.json()) as { rejected?: unknown };
    if (Array.isArray(data.rejected)) for (const id of data.rejected) if (typeof id === 'string') rejectedKnown.add(id);
  } catch {
    // older Worker or first run: start with an empty reject list
  }
  const discoverLimit = Number(process.env.DISCOVER_LIMIT ?? '250');
  const ghToken = process.env.SCAN_GITHUB_TOKEN || process.env.GITHUB_TOKEN;
  if (process.env.SKIP_DISCOVER !== '1' && discoverLimit > 0) {
    const searchIds = ghToken ? await discoverRepos(ghToken) : [];
    const awesomeIds = await awesomeCandidates();
    const candidates = [...new Set([...searchIds, ...awesomeIds])];
    let added = 0;
    for (const id of candidates) {
      // knownIds includes fresh-skipped detected entries too: they must never be
      // re-added as "new" candidates while their 7-day freshness window holds.
      if (targets.has(id) || knownIds.has(id) || rejectedKnown.has(id)) continue;
      addRepo(id);
      discovered.add(id);
      added += 1;
      if (added >= discoverLimit) break;
    }
    console.log(`Discovered ${candidates.length} candidate repo(s) (${rejectedKnown.size} known rejects); scanning ${added} new target(s)`);
  }

  const deps: ScannerDeps = {
    github: new GitHub({ token: ghToken || undefined }),
    fetch: defaultSafeFetch,
    resolveTxt: (hostname) => resolveTxt(hostname),
    now: () => new Date(),
    userAgent: 'MITNCRegistryBot/1.0',
  };

  console.log(`Scanning ${targets.size} target(s) against ${siteUrl}`);
  let batch: Array<RepoScanResult | SiteScanResult> = [];
  let applied = 0;
  let failures = 0;

  async function flush(): Promise<void> {
    if (batch.length === 0) return;
    const payload = batch;
    batch = [];
    const res = await siteFetch('/internal/import', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ results: payload }),
    });
    const data = (await res.json()) as { applied?: number };
    applied += data.applied ?? payload.length;
    console.log(`  imported ${payload.length} result(s) (total ${applied})`);
  }

  for (const target of targets.values()) {
    if (target.kind === 'repo') {
      const result = await scanRepo(target.id, deps);
      if (!result.ok) failures += 1;
      const state = result.ok
        ? `${result.facts.license_kind}${result.facts.claim ? `, @${result.facts.claim.login}` : ''}`
        : `error:${result.reason}`;
      if (discovered.has(target.id)) {
        const exact = result.ok && result.facts.license_kind === 'mitnc' && result.facts.mitnc_status === 'exact';
        if (!exact) {
          if (result.ok || result.reason === 'not_found') rejectedNow.push(target.id);
          console.log(`  skip  ${target.id}  not an exact MITNC-1.0 license (${state})`);
          continue;
        }
      }
      console.log(`  repo  ${target.id}  ${state}`);
      batch.push(result);
    } else {
      const result = await scanSite(target.id, deps, target.hosts);
      if (!result.ok) failures += 1;
      const primary = result.ok ? result.hosts.find((h) => h.host === target.id) : undefined;
      const state = primary
        ? primary.unreadable
          ? 'unreadable'
          : primary.probed
            ? 'probed 403'
            : primary.declared
              ? 'declared'
              : 'open'
        : 'error';
      console.log(`  site  ${target.id}  ${state}`);
      batch.push(result);
    }
    if (batch.length >= 20) await flush();
  }
  await flush();

  const latest = await loadRegistry();
  if (process.env.SKIP_SNAPSHOT !== '1') {
    const date = new Date().toISOString().slice(0, 10);
    const snapshotRes = await siteFetch(`/internal/snapshot?date=${date}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(process.env.MITNC_SIGNING_KEY ? { 'x-mitnc-sig': signSnapshot(latest.text, process.env.MITNC_SIGNING_KEY) } : {}),
      },
      body: latest.text,
    });
    console.log(`  snapshot ${date}: ${JSON.stringify(await snapshotRes.json())}`);

    if (process.env.SKIP_CARDS !== '1') {
      let cards = 0;
      for (const raw of latest.entries) {
        const entry = cardEntry(raw);
        if (!entry) continue;
        const svg = renderCardSvg(entry, siteUrl);
        if (!svg) continue;
        const png = renderCardPng(svg);
        const encoded = String(raw.id).split('/').map(encodeURIComponent).join('/');
        await siteFetch(`/internal/card/${encoded}.png`, {
          method: 'PUT',
          headers: { 'content-type': 'image/png' },
          body: new Uint8Array(png),
        });
        cards += 1;
      }
      console.log(`  cards uploaded: ${cards}`);
    }
  }

  if (process.env.SKIP_INDEX !== '1') {
    try {
      const res = await siteFetch('/internal/index', { method: 'POST' });
      console.log(`  index: ${JSON.stringify(await res.json())}`);
    } catch (err) {
      console.warn(`  index rebuild failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (rejectedNow.length > 0 || process.env.SKIP_DISCOVER !== '1') {
    try {
      const all = Array.from(new Set([...rejectedKnown, ...rejectedNow])).slice(-15000);
      const res = await siteFetch('/internal/discovery', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ rejected: all, updated_at: new Date().toISOString() }),
      });
      await res.json();
      if (rejectedNow.length > 0) console.log(`  discovery rejects remembered: +${rejectedNow.length} (total ${all.length})`);
    } catch (err) {
      console.warn(`  discovery state save failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (process.env.SKIP_INDEXNOW !== '1') {
    try {
      const parsed = JSON.parse(latest.text) as {
        changes?: Array<{ at: string; id: string; type: string; number?: number }>;
      };
      const fresh = (parsed.changes ?? []).filter(
        (ch) => (ch.type === 'claimed' || ch.type === 'detected') && ch.at >= syncStartedAt,
      );
      if (fresh.length > 0) {
        const urlList = Array.from(
          new Set([`${siteUrl}/`, `${siteUrl}/detected`, `${siteUrl}/feed.xml`, ...fresh.slice(-1000).map((ch) => `${siteUrl}/t/${ch.id}`)]),
        );
        const res = await fetch('https://api.indexnow.org/indexnow', {
          method: 'POST',
          headers: { 'content-type': 'application/json; charset=utf-8' },
          body: JSON.stringify({
            host: new URL(siteUrl).host,
            key: INDEXNOW_KEY,
            keyLocation: `${siteUrl}/${INDEXNOW_KEY}.txt`,
            urlList,
          }),
          signal: AbortSignal.timeout(15000),
        });
        console.log(`  indexnow ${res.status} (${urlList.length} url(s))`);
      }
    } catch (err) {
      console.warn(`  indexnow skipped: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  console.log(`Done. applied=${applied} failures=${failures}`);
  if (failures > 0 && applied === 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
