import { badgeHtml, badgeMarkdown } from './badge';
import { CANONICAL_NORMALIZED_SHA256, licenseKindLabel } from './license';
import type { Lang } from './lang';
import { computeCounts, primaryHost, type Entry, type RegistryFile, type RepoEntry, type SiteEntry } from './registry';
import { deriveRepoState, deriveSiteState, type RepoAction, type SiteAction, type RepoState, type SiteState } from './states';
import { buildTask, taskToJson, type TaskView } from './task';

export interface ResultModel {
  entry: Entry;
  kind: 'repo' | 'site';
  id: string;
  state: RepoState | SiteState;
  action: RepoAction | SiteAction;
  parentId?: string;
  unverifiedHosts?: string[];
  task: TaskView | null;
  json: Record<string, unknown>;
  badge: { svg_url: string; markdown: string; html: string } | null;
  share: { text: string; card_png: string; card_svg: string; badge_markdown: string } | null;
}

export interface ResultModelInput {
  entry: Entry;
  reg: RegistryFile;
  origin: string;
  lang: Lang;
  resolvedFrom?: string;
}

function encodePath(path: string): string {
  return path.split('/').map(encodeURIComponent).join('/');
}

export function githubBlobUrl(owner: string, name: string, branch: string, path: string): string {
  return `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/blob/${encodePath(branch)}/${encodePath(path)}`;
}

function repoEvidence(entry: RepoEntry): Record<string, unknown> {
  return {
    full_name: `${entry.owner}/${entry.name}`,
    description: entry.description,
    stars: entry.stars,
    homepage: entry.homepage,
    archived: entry.archived,
    fork: entry.fork,
    parent: entry.parent,
    license: {
      kind: entry.license_kind,
      label: licenseKindLabel(entry.license_kind),
      spdx: entry.license_spdx,
      path: entry.license_path,
      blob_url: entry.license_path ? githubBlobUrl(entry.owner, entry.name, entry.default_branch, entry.license_path) : null,
    },
    mitnc: {
      status: entry.mitnc_status,
      normalized_sha256: entry.mitnc_hash,
      canonical_sha256: CANONICAL_NORMALIZED_SHA256,
      features: entry.mitnc_features,
    },
    claim: entry.claim
      ? {
          login: entry.claim.login,
          commit: entry.claim.commit,
          commit_url: `https://github.com/${encodeURIComponent(entry.owner)}/${encodeURIComponent(entry.name)}/commit/${encodeURIComponent(entry.claim.commit)}`,
          committed_at: entry.claim.committed_at,
          permission: entry.claim.permission,
          method: entry.claim.method,
        }
      : null,
    claim_note: entry.claim_note,
    drift: entry.drift ?? null,
  };
}

function siteEvidence(entry: SiteEntry): Record<string, unknown> {
  return {
    hosts: entry.hosts,
    claim_method: entry.claim_method,
    drift: entry.drift ?? null,
    unverified_hosts: deriveSiteState(entry).unverifiedHosts ?? [],
  };
}

function shareText(entry: Entry, origin: string, lang: Lang): string {
  const base = origin.replace(/\/+$/, '');
  const url = `${base}/t/${entry.id}`;
  if (entry.kind === 'repo') {
    return lang === 'zh'
      ? `No. ${entry.number} · ${entry.id} 已切换为 MITNC-1.0：MIT 给所有人，Anthropic 除外。${url}`
      : `No. ${entry.number} · ${entry.id} switched to MITNC-1.0: MIT for everyone. Except Anthropic. ${url}`;
  }
  return lang === 'zh'
    ? `No. ${entry.number} · ${entry.id} 已屏蔽 Anthropic 爬虫。${url}`
    : `No. ${entry.number} · ${entry.id} blocks Anthropic crawlers. ${url}`;
}

export function buildResultModel(input: ResultModelInput): ResultModel {
  const { entry, reg, origin, lang, resolvedFrom } = input;
  const base = origin.replace(/\/+$/, '');

  if (entry.kind === 'repo') {
    const derived = deriveRepoState(entry, reg);
    const task = entry.readable
      ? buildTask({
          id: entry.id,
          kind: 'repo',
          state: derived.state,
          lang,
          origin: base,
          owner: entry.owner,
          name: entry.name,
          defaultBranch: entry.default_branch,
        })
      : null;

    const badgeMd = badgeMarkdown(entry, base);
    const badge = badgeMd
      ? { svg_url: `${base}/badge/${entry.id}.svg`, markdown: badgeMd, html: badgeHtml(entry, base) ?? '' }
      : null;
    const share =
      badgeMd && entry.listing === 'claimed'
        ? {
            text: shareText(entry, base, lang),
            card_png: `${base}/card/${entry.id}.png?v=2`,
            card_svg: `${base}/card/${entry.id}.svg?v=2`,
            badge_markdown: badgeMd,
          }
        : null;

    const json: Record<string, unknown> = {
      id: entry.id,
      kind: 'repo',
      state: derived.state,
      action: derived.action,
      listing: entry.listing,
      number: entry.readable && entry.listing === 'claimed' ? (entry.number ?? null) : null,
      claimed_at: entry.listing === 'claimed' ? (entry.claimed_at ?? null) : null,
      first_seen_at: entry.first_seen_at,
      last_verified_at: entry.last_verified_at,
      error: entry.error ?? null,
      ...repoEvidence(entry),
      parent_entry: derived.parentId ?? null,
      task: task ? taskToJson(task) : null,
      badge_url: badge ? badge.svg_url : null,
      share,
      result_page: `${base}/t/${entry.id}`,
    };
    if (resolvedFrom) json.resolved_from = resolvedFrom;

    return {
      entry,
      kind: 'repo',
      id: entry.id,
      state: derived.state,
      action: derived.action,
      parentId: derived.parentId,
      task,
      json,
      badge,
      share,
    };
  }

  const derived = deriveSiteState(entry);
  const task = buildTask({ id: entry.id, kind: 'site', state: derived.state, lang, origin: base });
  const badgeMd = badgeMarkdown(entry, base);
  const badge = badgeMd ? { svg_url: `${base}/badge/${entry.id}.svg`, markdown: badgeMd, html: badgeHtml(entry, base) ?? '' } : null;
  const share =
    badgeMd && entry.listing === 'claimed'
      ? {
          text: shareText(entry, base, lang),
          card_png: `${base}/card/${entry.id}.png?v=2`,
          card_svg: `${base}/card/${entry.id}.svg?v=2`,
          badge_markdown: badgeMd,
        }
      : null;

  const primary = primaryHost(entry);
  const json: Record<string, unknown> = {
    id: entry.id,
    kind: 'site',
    state: derived.state,
    action: derived.action,
    listing: entry.listing,
    number: entry.listing === 'claimed' ? (entry.number ?? null) : null,
    claimed_at: entry.listing === 'claimed' ? (entry.claimed_at ?? null) : null,
    drift: entry.drift ?? null,
    first_seen_at: entry.first_seen_at,
    last_verified_at: entry.last_verified_at,
    error: entry.error ?? null,
    declared: primary?.declared ?? false,
    probed: primary?.probed ?? false,
    ...siteEvidence(entry),
    task: task ? taskToJson(task) : null,
    badge_url: badge ? badge.svg_url : null,
    share,
    result_page: `${base}/t/${entry.id}`,
  };
  if (resolvedFrom) json.resolved_from = resolvedFrom;

  return {
    entry,
    kind: 'site',
    id: entry.id,
    state: derived.state,
    action: derived.action,
    unverifiedHosts: derived.unverifiedHosts,
    task,
    json,
    badge,
    share,
  };
}

export interface RegistryJson {
  updated_at: string;
  origin?: string;
  counts: ReturnType<typeof computeCounts>;
  entries: Array<Record<string, unknown>>;
}

export function buildRegistryJson(reg: RegistryFile, origin: string): RegistryJson {
  const base = origin.replace(/\/+$/, '');
  const entries = reg.entries.map((entry) => {
    if (entry.kind === 'repo') {
      const derived = deriveRepoState(entry, reg);
      return {
        id: entry.id,
        kind: 'repo',
        listing: entry.listing,
        state: derived.state,
        number: entry.listing === 'claimed' ? (entry.number ?? null) : null,
        first_seen_at: entry.first_seen_at,
        claimed_at: entry.listing === 'claimed' ? (entry.claimed_at ?? null) : null,
        last_verified_at: entry.last_verified_at,
        license: entry.license_kind,
        license_spdx: entry.license_spdx,
        stars: entry.stars,
        archived: entry.archived,
        fork: entry.fork,
        parent: entry.parent,
        claim: entry.claim ? { login: entry.claim.login, commit: entry.claim.commit, committed_at: entry.claim.committed_at, permission: entry.claim.permission } : null,
        result_page: `${base}/t/${entry.id}`,
        json_url: `${base}/t/${entry.id}.json`,
      };
    }
    const derived = deriveSiteState(entry);
    const primary = primaryHost(entry);
    return {
      id: entry.id,
      kind: 'site',
      listing: entry.listing,
      state: derived.state,
      number: entry.listing === 'claimed' ? (entry.number ?? null) : null,
      first_seen_at: entry.first_seen_at,
      claimed_at: entry.listing === 'claimed' ? (entry.claimed_at ?? null) : null,
      last_verified_at: entry.last_verified_at,
      declared: primary?.declared ?? false,
      probed: primary?.probed ?? false,
      claim_method: entry.claim_method,
      hosts: entry.hosts.map((h) => ({ host: h.host, declared: h.declared, probed: h.probed, unreadable: h.unreadable })),
      result_page: `${base}/t/${entry.id}`,
      json_url: `${base}/t/${entry.id}.json`,
    };
  });
  return { updated_at: reg.updated_at, origin: base, counts: computeCounts(reg), entries };
}

export function buildRegistryCsv(reg: RegistryFile, origin: string): string {
  const base = origin.replace(/\/+$/, '');
  const header = ['id', 'kind', 'listing', 'state', 'number', 'first_seen_at', 'claimed_at', 'last_verified_at', 'detail', 'result_page', 'json_url'];
  const rows: string[][] = [header];
  for (const entry of reg.entries) {
    if (entry.kind === 'repo') {
      const derived = deriveRepoState(entry, reg);
      rows.push([
        entry.id,
        'repo',
        entry.listing,
        derived.state,
        entry.listing === 'claimed' && entry.number != null ? String(entry.number) : '',
        entry.first_seen_at,
        entry.listing === 'claimed' ? (entry.claimed_at ?? '') : '',
        entry.last_verified_at,
        entry.claim ? `${entry.license_kind}; claim=${entry.claim.login}; commit=${entry.claim.commit}` : entry.license_kind,
        `${base}/t/${entry.id}`,
        `${base}/t/${entry.id}.json`,
      ]);
    } else {
      const derived = deriveSiteState(entry);
      const primary = primaryHost(entry);
      const detail = `declared=${primary?.declared ? 'yes' : 'no'}; probed=${primary?.probed ? 'yes' : 'no'}; claim=${entry.claim_method ?? 'none'}`;
      rows.push([
        entry.id,
        'site',
        entry.listing,
        derived.state,
        entry.listing === 'claimed' && entry.number != null ? String(entry.number) : '',
        entry.first_seen_at,
        entry.listing === 'claimed' ? (entry.claimed_at ?? '') : '',
        entry.last_verified_at,
        detail,
        `${base}/t/${entry.id}`,
        `${base}/t/${entry.id}.json`,
      ]);
    }
  }
  return rows.map((row) => row.map((cell) => (/[",\n\r]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell)).join(',')).join('\n') + '\n';
}
