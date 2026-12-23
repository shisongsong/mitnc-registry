import { licenseKindLabel } from './license';
import { computeCounts, type RegistryFile } from './registry';
import { deriveRepoState, deriveSiteState, type RepoState, type SiteState } from './states';

export const DETECTED_PER_PAGE = 50;

export interface IndexEntry {
  id: string;
  kind: 'repo' | 'site';
  listing: 'claimed' | 'detected';
  number: number | null;
  stars: number | null;
  license: string | null;
  state: RepoState | SiteState;
  description: string | null;
  claimed_at: string | null;
  first_seen_at: string;
  last_verified_at: string;
}

export interface RegistryIndex {
  version: 1;
  updated_at: string;
  counts: ReturnType<typeof computeCounts>;
  entries: IndexEntry[];
}

export interface DetectedQuery {
  q?: string | null;
  page?: number | string | null;
  per?: number | string | null;
  sort?: string | null;
}

export interface DetectedResult {
  q: string;
  sort: 'stars' | 'recent';
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
  entries: IndexEntry[];
}

/** Derived, compact, rebuildable view of the registry. */
export function buildRegistryIndex(reg: RegistryFile): RegistryIndex {
  const entries: IndexEntry[] = reg.entries.map((e) => {
    if (e.kind === 'repo') {
      return {
        id: e.id,
        kind: 'repo',
        listing: e.listing,
        number: e.number ?? null,
        stars: e.readable ? e.stars : null,
        license: e.readable ? licenseKindLabel(e.license_kind) : null,
        state: deriveRepoState(e, reg).state,
        description: e.readable && e.description ? e.description.slice(0, 240) : null,
        claimed_at: e.claimed_at ?? null,
        first_seen_at: e.first_seen_at,
        last_verified_at: e.last_verified_at,
      };
    }
    return {
      id: e.id,
      kind: 'site',
      listing: e.listing,
      number: e.number ?? null,
      stars: null,
      license: null,
      state: deriveSiteState(e).state,
      description: null,
      claimed_at: e.claimed_at ?? null,
      first_seen_at: e.first_seen_at,
      last_verified_at: e.last_verified_at,
    };
  });
  return { version: 1, updated_at: reg.updated_at, counts: computeCounts(reg), entries };
}

function intParam(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

export function searchDetected(index: RegistryIndex, query: DetectedQuery = {}): DetectedResult {
  const per = Math.min(Math.max(intParam(query.per, DETECTED_PER_PAGE), 1), 100);
  const sort = query.sort === 'recent' ? 'recent' : 'stars';
  const q = String(query.q ?? '').trim().toLowerCase().slice(0, 80);
  const tokens = q.split(/\s+/).filter(Boolean);

  let list = index.entries.filter((e) => e.listing === 'detected');
  if (tokens.length > 0) {
    list = list.filter((e) => {
      const haystack = `${e.id} ${e.description ?? ''} ${e.license ?? ''}`.toLowerCase();
      return tokens.every((t) => haystack.includes(t));
    });
  }
  list.sort((a, b) => {
    if (sort === 'recent') return b.last_verified_at.localeCompare(a.last_verified_at) || a.id.localeCompare(b.id);
    return (b.stars ?? -1) - (a.stars ?? -1) || a.id.localeCompare(b.id);
  });

  const total = list.length;
  const total_pages = Math.max(1, Math.ceil(total / per));
  const page = Math.min(Math.max(intParam(query.page, 1), 1), total_pages);
  return {
    q,
    sort,
    page,
    per_page: per,
    total,
    total_pages,
    entries: list.slice((page - 1) * per, page * per),
  };
}
