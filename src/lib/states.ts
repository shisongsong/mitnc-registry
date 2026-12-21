import type { RegistryFile, RepoEntry, SiteEntry } from './registry';
import { primaryHost } from './registry';

export type RepoState =
  | 'no_license'
  | 'permissive'
  | 'other_license'
  | 'mitnc_detected'
  | 'mitnc_claimed'
  | 'fork_of_claimed'
  | 'archived'
  | 'unknown';

export type RepoAction = 'switch' | 'add_mitnc' | 'claim_repo' | 'copy_badge' | 'go_parent' | 'none';

export interface RepoStateView {
  state: RepoState;
  action: RepoAction;
  parentId?: string;
  parentClaimed?: boolean;
}

export function deriveRepoState(entry: RepoEntry, reg?: RegistryFile): RepoStateView {
  if (!entry.readable) return { state: 'unknown', action: 'none' };

  if (entry.fork && entry.parent && entry.parent !== entry.id && reg) {
    const parent = reg.entries.find((e) => e.id === entry.parent && e.kind === 'repo') as RepoEntry | undefined;
    if (parent?.listing === 'claimed') return { state: 'fork_of_claimed', action: 'go_parent', parentId: parent.id };
  }

  if (entry.listing === 'claimed') return { state: 'mitnc_claimed', action: 'copy_badge' };
  if (entry.archived) return { state: 'archived', action: 'none' };

  switch (entry.license_kind) {
    case 'mitnc':
      return { state: 'mitnc_detected', action: 'claim_repo' };
    case 'none':
      return { state: 'no_license', action: 'add_mitnc' };
    case 'mit':
    case 'apache-2.0':
    case 'bsd':
      return { state: 'permissive', action: 'switch' };
    case 'other':
      return { state: 'other_license', action: 'switch' };
    default:
      return { state: 'unknown', action: 'none' };
  }
}

export type SiteState = 'open' | 'declared_detected' | 'claimed_declared' | 'claimed_probed' | 'partial' | 'unknown';

export type SiteAction = 'block' | 'claim_site' | 'copy_badge' | 'complete_hosts' | 'none';

export interface SiteStateView {
  state: SiteState;
  action: SiteAction;
  unverifiedHosts?: string[];
}

export function deriveSiteState(entry: SiteEntry): SiteStateView {
  const primary = primaryHost(entry);
  if (!primary || primary.unreadable) return { state: 'unknown', action: 'none' };

  const claimed = entry.listing === 'claimed';

  if (!primary.declared) {
    // A claim without a declaration is not a listing; scanner will downgrade it.
    return { state: 'open', action: 'block' };
  }
  if (!claimed) return { state: 'declared_detected', action: 'claim_site' };

  const unverifiedHosts = entry.hosts
    .filter((h) => h.host !== primary.host && (h.unreadable || !h.declared || !(h.claim_wellknown || h.claim_dns)))
    .map((h) => h.host);
  if (unverifiedHosts.length > 0) return { state: 'partial', action: 'complete_hosts', unverifiedHosts };

  if (primary.probed) return { state: 'claimed_probed', action: 'copy_badge' };
  return { state: 'claimed_declared', action: 'copy_badge' };
}
